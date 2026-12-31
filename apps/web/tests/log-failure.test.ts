import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { logFailure } from '../src/lib/log-failure';

const SRC = new URL('../src/', import.meta.url).pathname;

describe('logging a failure', () => {
  afterEach(() => vi.restoreAllMocks());

  it('keeps the kind, database code and place, and drops what the person wrote', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const cause = Object.assign(new Error('Key (email)=(pat@example.invalid) exists'), {
      code: '23505',
      detail: 'pat@example.invalid',
    });
    const error = Object.assign(
      new Error('Failed query: insert\nparams: pat@example.invalid,Call my sister', { cause }),
      { name: 'DrizzleQueryError', params: ['Call my sister'] }
    );
    logFailure('POST /api/facts', error);

    const line = log.mock.calls.flat().join(' ');
    expect(line).toContain('POST /api/facts');
    expect(line).toContain('DrizzleQueryError');
    expect(line).toContain('23505');
    expect(line).toContain('log-failure.test');
    expect(line).not.toMatch(/pat@example|sister|params/);
  });

  it('handles something thrown that is not an Error', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    logFailure('GET /api/route', 'Call my sister');
    expect(log.mock.calls.flat().join(' ')).not.toContain('sister');
  });

  it('is the only way server code logs a caught error', () => {
    const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter(file =>
      /\.tsx?$/.test(file)
    );
    expect(files.length).toBeGreaterThan(50);
    const raw = files.filter(file =>
      /console\.(error|warn|log)\([^;]*,\s*(error|e|err|cause)(\.message)?\s*\)/.test(
        readFileSync(join(SRC, file), 'utf8')
      )
    );
    expect(raw).toEqual([]);
  });
});
