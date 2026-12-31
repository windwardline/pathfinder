import type { GuideAnswers } from '@pathfinder/core';
import { guideAnswersSchema } from './answers-schema';

const KEY = 'pf-va-id-answers';
const KEEP_FOR = 24 * 60 * 60_000;

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Keeps answers on this device, so an emailed sign-in link can come back to them. */
export function storePending(storage: Store, answers: GuideAnswers, now: number) {
  storage.setItem(KEY, JSON.stringify({ answers, savedAt: now }));
}

/** The kept answers, or null. Anything a day old or unreadable is deleted. */
export function readPending(storage: Store, now: number): GuideAnswers | null {
  const stored = storage.getItem(KEY);
  if (stored === null) return null;
  try {
    const { answers, savedAt } = JSON.parse(stored);
    const age = now - savedAt;
    const parsed = guideAnswersSchema.safeParse(answers);
    if (parsed.success && age >= 0 && age <= KEEP_FOR) return parsed.data;
  } catch {
    // Unreadable, so it is deleted below.
  }
  clearPending(storage);
  return null;
}

export function clearPending(storage: Store) {
  storage.removeItem(KEY);
}

/** Whether this browser holds answers that were never saved. */
export function hasPending(): boolean {
  try {
    return readPending(window.localStorage, Date.now()) !== null;
  } catch {
    return false;
  }
}
