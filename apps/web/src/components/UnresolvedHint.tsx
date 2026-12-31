import Link from 'next/link';
import type { RouteStep } from '@/lib/client-api';

/** Shown when a blocked step waits on a Fact that no Action is linked to resolve. */
export function UnresolvedHint({ step }: { step: RouteStep }) {
  if (!step.reasonCodes.includes('BLOCKED_BY_CONSTRAINT')) return null;
  return (
    <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
      Nothing on your Route takes care of this yet. Correct the Fact to link the Action that does,
      or mark it no longer current if it is already settled.{' '}
      <Link href="/facts" className="text-spruce underline underline-offset-2">
        Fix this in Facts
      </Link>
    </p>
  );
}
