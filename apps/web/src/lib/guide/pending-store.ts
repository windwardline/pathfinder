import type { ZodType } from 'zod';
import { isFresh } from './pending-age';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** One guide's answers, kept on this device so an emailed sign-in link can come back to them. */
export function pendingStore<Answers>(key: string, schema: ZodType<Answers>) {
  const clear = (storage: Pick<Store, 'removeItem'>) => storage.removeItem(key);

  /** The kept answers, or null. Anything a day old or unreadable is deleted. */
  const read = (storage: Store, now: number): Answers | null => {
    const stored = storage.getItem(key);
    if (stored === null) return null;
    try {
      const { answers, savedAt } = JSON.parse(stored);
      const parsed = schema.safeParse(answers);
      if (parsed.success && isFresh(savedAt, now)) return parsed.data;
    } catch {
      // Unreadable, so it is deleted below.
    }
    clear(storage);
    return null;
  };

  return {
    read,
    clear,
    store: (storage: Store, answers: Answers, now: number) =>
      storage.setItem(key, JSON.stringify({ answers, savedAt: now })),
    /** Whether this browser holds answers that were never saved. */
    has: (): boolean => {
      try {
        return read(window.localStorage, Date.now()) !== null;
      } catch {
        return false;
      }
    },
  };
}
