'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SAVE_GUIDE_PATH } from '@/lib/after-sign-in';
import { hasPending } from '@/lib/guide/pending-answers';

const subscribe = () => () => {};

/** Offers a route that was never saved, such as when the first sign-in link expired. */
export function PendingGuide() {
  const waiting = useSyncExternalStore(subscribe, hasPending, () => false);
  if (!waiting) return null;
  return (
    <Link
      href={SAVE_GUIDE_PATH}
      className="mb-6 flex min-h-11 items-center justify-between gap-3 rounded-xl bg-spruce-soft px-5 py-3.5 text-sm text-spruce-ink hover:opacity-90"
    >
      <span>Your Virginia ID route is on this device but not saved yet. Finish saving it.</span>
      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
    </Link>
  );
}
