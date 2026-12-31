import { describe, expect, it } from 'vitest';
import type { GuideAnswers } from '@pathfinder/core';
import { clearPending, readPending, storePending } from '../src/lib/guide/pending-answers';
import { dropOldPending } from '../src/lib/guide/pending-age';
import { afterSignIn, signInPath } from '../src/lib/after-sign-in';

const HOUR = 3_600_000;
const answers: GuideAnswers = { papers: ['prison-form', 'ssn-known'], born: 'virginia' };

function memory() {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

describe('answers kept through sign-in', () => {
  it('are still there after 23 hours, and gone after 25', () => {
    const storage = memory();
    storePending(storage, answers, 0);
    expect(readPending(storage, 23 * HOUR)).toEqual(answers);
    expect(readPending(storage, 25 * HOUR)).toBeNull();
    expect(storage.items.size).toBe(0);
  });

  it('are erased by any page once a day has passed', () => {
    const storage = memory();
    storePending(storage, answers, 0);
    dropOldPending(storage, 23 * HOUR);
    expect(storage.items.size).toBe(1);
    dropOldPending(storage, 25 * HOUR);
    expect(storage.items.size).toBe(0);
  });

  it.each([
    ['bad JSON', () => '{nope'],
    ['an unknown paper', () => JSON.stringify({ answers: { papers: ['x'], born: 'virginia' }, savedAt: 0 })],
    ['no time', () => JSON.stringify({ answers })],
    ['a time in the future', () => JSON.stringify({ answers, savedAt: 9 * HOUR })],
  ])('are dropped when storage holds %s', (_name, stored) => {
    const storage = memory();
    storePending(storage, answers, 0);
    const [key] = [...storage.items.keys()];
    storage.items.set(key, stored());
    expect(readPending(storage, HOUR)).toBeNull();
    expect(storage.items.size).toBe(0);
  });

  it('are gone once cleared', () => {
    const storage = memory();
    storePending(storage, answers, 0);
    clearPending(storage);
    expect(readPending(storage, 1)).toBeNull();
  });
});

describe('where sign-in goes next', () => {
  it.each([
    undefined,
    '',
    '/',
    '/account',
    'https://evil.example',
    '//evil.example',
    '/virginia-id/save/../../account',
    '/virginia-id/save?x=1',
    ['/virginia-id/save', '/virginia-id/save'],
  ])('sends %s to the Route', next => {
    expect(afterSignIn(next)).toBe('/');
  });

  it('accepts only the save page', () => {
    expect(afterSignIn('/virginia-id/save')).toBe('/virginia-id/save');
  });

  it('keeps the destination when sign-in reports a problem', () => {
    expect(signInPath('/virginia-id/save', 'RateLimit')).toBe(
      '/signin?error=RateLimit&next=%2Fvirginia-id%2Fsave'
    );
    expect(signInPath('/', 'RateLimit')).toBe('/signin?error=RateLimit');
    expect(signInPath('/virginia-id/save')).toBe('/signin?next=%2Fvirginia-id%2Fsave');
  });
});
