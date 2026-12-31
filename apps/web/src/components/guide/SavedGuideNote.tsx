'use client';

import Link from 'next/link';
import type { GuideId } from '@pathfinder/core';
import { isOverdue } from '@pathfinder/core/src/rules/review';
import { GUIDES } from '@/lib/guide/guides';

/**
 * A saved step is a snapshot. This says when it has gone stale and leads back
 * to the guide, which works out a new route.
 */
export function SavedGuideNote({
  guide = 'va-id',
  checkedOn,
  deadline,
  now,
}: {
  guide?: GuideId;
  checkedOn: string;
  deadline?: string;
  now: number;
}) {
  const late = deadline !== undefined && now > Date.parse(deadline);
  const stale = isOverdue({ source: { checkedOn } }, new Date(now).toISOString().slice(0, 10));
  return (
    <div className="mt-2 text-sm leading-relaxed">
      {late && (
        <p className="font-medium text-amber">
          The last day for this step has passed. Answer the guide again before you go.
        </p>
      )}
      {stale && (
        <p className="font-medium text-amber">
          We last checked this rule more than 90 days ago. Call before you go.
        </p>
      )}
      <Link
        href={GUIDES[guide].path}
        className="inline-flex min-h-11 items-center text-spruce underline underline-offset-2"
      >
        Turned away, or something changed? Answer the {GUIDES[guide].noun} guide again
      </Link>
    </div>
  );
}
