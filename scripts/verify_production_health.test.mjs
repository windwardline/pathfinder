import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const verifier = new URL('./verify_production_health.mjs', import.meta.url);

async function runVerifier(healthResponse) {
  const responses = Array.isArray(healthResponse) ? healthResponse : [healthResponse];
  let requestCount = 0;
  const server = createServer((_request, response) => {
    const body = responses[Math.min(requestCount, responses.length - 1)];
    requestCount++;
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body));
  });

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.notEqual(address, null);
  assert.equal(typeof address, 'object');

  const child = spawn(process.execPath, [verifier.pathname], {
    env: {
      ...process.env,
      HEALTH_URL: `http://127.0.0.1:${address.port}/api/health`,
      HEALTH_RETRY_DELAY_MS: '50',
    },
  });

  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8').on('data', chunk => {
    stdout += chunk;
  });
  child.stderr.setEncoding('utf8').on('data', chunk => {
    stderr += chunk;
  });

  const [exitCode] = await once(child, 'close');
  server.close();
  await once(server, 'close');

  return { exitCode, stdout, stderr };
}

test('reports ready only when the public health contract is complete', async () => {
  const result = await runVerifier({
    status: 'ready',
    checks: {
      application: true,
      database: true,
      configuration: true,
      route_engine: true,
    },
    versions: {
      application: '1.2.0',
      commit: 'abc1234',
      schema: 'release-1',
      engine: '1.2.0',
      rule_set: 'release-1',
    },
    correlation_id: '00000000-0000-4000-8000-000000000000',
  });

  assert.equal(result.exitCode, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).outcome, 'ready');
});

test('retries once and reports ready when a cold-start miss recovers', async () => {
  const ready = {
    status: 'ready',
    checks: {
      application: true,
      database: true,
      configuration: true,
      route_engine: true,
    },
    versions: {
      application: '1.2.0',
      commit: 'abc1234',
      schema: 'release-1',
      engine: '1.2.0',
      rule_set: 'release-1',
    },
    correlation_id: '00000000-0000-4000-8000-000000000000',
  };
  const coldStart = {
    ...ready,
    status: 'degraded',
    checks: { ...ready.checks, database: false },
  };

  const result = await runVerifier([coldStart, ready]);

  assert.equal(result.exitCode, 0, result.stderr);
  const events = result.stdout.trim().split('\n').map(line => JSON.parse(line));
  assert.equal(events.length, 2);
  assert.equal(events[0].outcome, 'retrying');
  assert.deepEqual(events[0].failed_checks, ['database']);
  assert.equal(events[1].outcome, 'ready');
  assert.equal(events[1].attempt, 2);
});

test('fails cleanly when release identity is incomplete', async () => {
  const result = await runVerifier({
    status: 'ready',
    checks: {
      application: true,
      database: true,
      configuration: true,
      route_engine: true,
    },
    versions: { application: '1.2.0' },
    correlation_id: '00000000-0000-4000-8000-000000000000',
  });

  assert.equal(result.exitCode, 1);
  assert.doesNotMatch(result.stderr, /SyntaxError/);
  assert.equal(JSON.parse(result.stderr).outcome, 'failed');
});

async function runQuickCheck(replies) {
  const paths = [];
  const server = createServer((request, response) => {
    const { status, body } = replies[Math.min(paths.length, replies.length - 1)];
    paths.push(request.url);
    response.writeHead(status, { 'content-type': 'text/html' });
    response.end(body);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const child = spawn(process.execPath, [verifier.pathname], {
    env: {
      ...process.env,
      HEALTH_SCOPE: 'app',
      HEALTH_URL: `http://127.0.0.1:${server.address().port}/api/health`,
      HEALTH_RETRY_DELAY_MS: '50',
    },
  });
  const [exitCode] = await once(child, 'close');
  server.close();
  await once(server, 'close');
  return { exitCode, paths };
}

const signIn = { status: 200, body: '<title>Sign in · Pathfinder</title>' };

test('the quick check reads the sign-in page and never the database route', async () => {
  assert.deepEqual(await runQuickCheck([signIn]), { exitCode: 0, paths: ['/signin'] });
});

test('the quick check retries once, then fails', async () => {
  const down = { status: 500, body: '' };
  assert.equal((await runQuickCheck([down, signIn])).exitCode, 0);
  assert.equal((await runQuickCheck([down])).exitCode, 1);
  assert.equal((await runQuickCheck([{ status: 200, body: 'another page' }])).exitCode, 1);
});

test('a quick run cannot stand in for a full one', async () => {
  const workflow = await readFile(
    new URL('../.github/workflows/production-health.yml', import.meta.url), 'utf8');
  assert.match(workflow, /name: \$\{\{ inputs\.scope == 'app' && '[^']+' \|\| 'Verify production readiness' \}\}/);
  assert.match(workflow, /group: production-health-\$\{\{ inputs\.scope \|\| 'full' \}\}/);
  assert.match(workflow, /default: full/);
  // Without this line every quick run would be a full one and wake the database.
  assert.match(workflow, /HEALTH_SCOPE: \$\{\{ inputs\.scope \|\| 'full' \}\}/);
  const alert = await readFile(
    new URL('../.github/workflows/production-alert.yml', import.meta.url), 'utf8');
  assert.match(workflow, /run-name: .*'Production health \(app\)' \|\| 'Production health'/);
  assert.match(alert, /WORKFLOW_NAME: \$\{\{ github\.event\.workflow_run\.display_title \}\}/);
  assert.match(alert, /select\(\.title == env\.TITLE\)/);
});
