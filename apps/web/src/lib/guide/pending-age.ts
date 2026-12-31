import { GUIDES } from './guides';

const KEYS = Object.values(GUIDES).map(guide => guide.pendingKey);
const KEEP_FOR = 24 * 60 * 60_000;

export function isFresh(savedAt: unknown, now: number): boolean {
  const age = now - Number(savedAt);
  return age >= 0 && age <= KEEP_FOR;
}

/**
 * Erases kept answers once a day has passed. Every page runs this, so it stays
 * apart from the code that reads the answers.
 */
export function dropOldPending(storage: Pick<Storage, 'getItem' | 'removeItem'>, now: number) {
  for (const key of KEYS) {
    const stored = storage.getItem(key);
    if (stored === null) continue;
    try {
      if (isFresh(JSON.parse(stored).savedAt, now)) continue;
    } catch {
      // Unreadable, so it is erased below.
    }
    storage.removeItem(key);
  }
}

/** Erases the answers to every guide, for the next person on a shared computer. */
export function clearAllPending(storage: Pick<Storage, 'removeItem'>) {
  for (const key of KEYS) storage.removeItem(key);
}
