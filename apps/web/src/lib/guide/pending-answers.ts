import type { GuideAnswers } from '@pathfinder/core';
import { guideAnswersSchema } from './answers-schema';
import { PENDING_KEY, isFresh } from './pending-age';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Keeps answers on this device, so an emailed sign-in link can come back to them. */
export function storePending(storage: Store, answers: GuideAnswers, now: number) {
  storage.setItem(PENDING_KEY, JSON.stringify({ answers, savedAt: now }));
}

/** The kept answers, or null. Anything a day old or unreadable is deleted. */
export function readPending(storage: Store, now: number): GuideAnswers | null {
  const stored = storage.getItem(PENDING_KEY);
  if (stored === null) return null;
  try {
    const { answers, savedAt } = JSON.parse(stored);
    const parsed = guideAnswersSchema.safeParse(answers);
    if (parsed.success && isFresh(savedAt, now)) return parsed.data;
  } catch {
    // Unreadable, so it is deleted below.
  }
  clearPending(storage);
  return null;
}

export function clearPending(storage: Store) {
  storage.removeItem(PENDING_KEY);
}

/** Whether this browser holds answers that were never saved. */
export function hasPending(): boolean {
  try {
    return readPending(window.localStorage, Date.now()) !== null;
  } catch {
    return false;
  }
}
