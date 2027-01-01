'use client';

import { useEffect, useRef } from 'react';

/** Takes the reader to what changed when `change` does, and leaves them alone on arrival. */
export function MoveFocus({ change, to }: { change: string; to: string }) {
  const seen = useRef(change);
  useEffect(() => {
    if (seen.current === change) return;
    seen.current = change;
    const target = document.getElementById(to);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'nearest' });
  }, [change, to]);
  return null;
}
