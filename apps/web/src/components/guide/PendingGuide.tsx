'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { GuideId } from '@pathfinder/core';
import { pendingFood } from '@/lib/food/pending';
import { GUIDES } from '@/lib/guide/guides';
import { hasPending } from '@/lib/guide/pending-answers';

const subscribe = () => () => {};
const HAS: Record<GuideId, () => boolean> = { 'va-food': pendingFood.has, 'va-id': hasPending };

/** Offers each route that was never saved, such as when the first sign-in link expired. */
export function PendingGuide({ guides }: { guides: GuideId[] }) {
  return guides.map(guide => <Pending key={guide} guide={guide} />);
}

function Pending({ guide }: { guide: GuideId }) {
  const waiting = useSyncExternalStore(subscribe, HAS[guide], () => false);
  if (!waiting) return null;
  return (
    <Link
      href={GUIDES[guide].savePath}
      className="mb-6 flex min-h-11 items-center justify-between gap-3 rounded-xl bg-spruce-soft px-5 py-3.5 text-sm text-spruce-ink hover:opacity-90"
    >
      <span>
        Your {GUIDES[guide].route} is on this device but not saved yet. Finish saving it.
      </span>
      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
    </Link>
  );
}
