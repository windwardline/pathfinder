import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/auth', () => ({ auth: vi.fn(async () => null), handlers: {} }));

const app = fileURLToPath(new URL('../src/app', import.meta.url));
const writers = readdirSync(app, { recursive: true, encoding: 'utf8' })
  .filter(file => file.endsWith('route.ts'))
  // Auth.js checks its own token on sign-in and sign-out.
  .filter(file => !file.includes('[...nextauth]'))
  .flatMap(file =>
    [...readFileSync(join(app, file), 'utf8').matchAll(/export (?:async function|function|const) (POST|PUT|PATCH|DELETE)\b/g)]
      .map(([, method]) => ({ file, method }))
  );

const call = async (file: string, method: string, headers: Record<string, string>) => {
  const handler = (await import(/* @vite-ignore */ join(app, file)))[method];
  const request = new Request('https://pathfinder.example/api', {
    method,
    headers: { host: 'pathfinder.example', ...headers },
    body: '{}',
  });
  return handler(request, { params: Promise.resolve({}) }) as Promise<Response>;
};

describe('requests that change something', () => {
  it('finds every endpoint', () => expect(writers.length).toBeGreaterThan(14));

  it.each(writers)('$method $file refuses another site', async ({ file, method }) => {
    for (const origin of ['https://other.example', 'https://sub.pathfinder.example', 'null']) {
      const response = await call(file, method, { origin });
      expect(response.status).toBe(403);
    }
  });

  it('goes by what the browser says when there is no origin', async () => {
    const { file, method } = writers[0];
    for (const site of ['cross-site', 'same-site']) {
      expect((await call(file, method, { 'sec-fetch-site': site })).status).toBe(403);
    }
    expect((await call(file, method, { 'sec-fetch-site': 'same-origin' })).status).not.toBe(403);
    expect((await call(file, method, {})).status).not.toBe(403);
  });

  it.each(writers)('$method $file accepts its own pages', async ({ file, method }) => {
    const response = await call(file, method, { origin: 'https://pathfinder.example' });
    expect(response.status).not.toBe(403);
  });
});
