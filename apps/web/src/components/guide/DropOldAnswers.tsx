'use client';

import { useEffect } from 'react';
import { dropOldPending } from '@/lib/guide/pending-age';

/** Erases ID guide answers left on this device for more than a day. */
export function DropOldAnswers() {
  useEffect(() => {
    try {
      dropOldPending(window.localStorage, Date.now());
    } catch {
      // Storage is blocked, so nothing was kept.
    }
  }, []);
  return null;
}
