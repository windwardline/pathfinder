import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REASON_TEXT, reasonsFor } from '../src/lib/reason-codes';

const engine = readFileSync(
  new URL('../../../packages/core/src/routing/RouteEngine.ts', import.meta.url),
  'utf8'
);

describe('what decided a step’s place', () => {
  it('has plain words for every code the Route Engine can give', () => {
    const codes = new Set(engine.match(/(?<=')[A-Z]+(?:_[A-Z]+)+(?=')/g));
    expect(codes.size).toBeGreaterThan(10);
    expect(Object.keys(REASON_TEXT).sort()).toEqual([...codes].sort());
  });

  it('never shows a code, even one it does not know', () => {
    expect(reasonsFor(['HARD_PREREQUISITE', 'SOMETHING_NEW'])).toEqual([REASON_TEXT.HARD_PREREQUISITE]);
  });
});
