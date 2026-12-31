export const PENDING_KEY = 'pf-va-id-answers';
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
  const stored = storage.getItem(PENDING_KEY);
  if (stored === null) return;
  try {
    if (isFresh(JSON.parse(stored).savedAt, now)) return;
  } catch {
    // Unreadable, so it is erased below.
  }
  storage.removeItem(PENDING_KEY);
}
