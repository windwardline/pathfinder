'use client';

import { PENDING_KEY } from '@/lib/guide/pending-age';

/** Signing out also erases ID guide answers, for the next person on a shared computer. */
export function SignOutSubmit({ className }: { className: string }) {
  const forget = () => {
    try {
      window.localStorage.removeItem(PENDING_KEY);
    } catch {
      // Storage is blocked, so nothing was kept.
    }
  };
  return (
    <button type="submit" onClick={forget} className={className}>
      Sign out
    </button>
  );
}
