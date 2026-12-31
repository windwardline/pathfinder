'use client';

import { clearAllPending } from '@/lib/guide/pending-age';

/** Signing out also erases guide answers, for the next person on a shared computer. */
export function SignOutSubmit({ className }: { className: string }) {
  const forget = () => {
    try {
      clearAllPending(window.localStorage);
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
