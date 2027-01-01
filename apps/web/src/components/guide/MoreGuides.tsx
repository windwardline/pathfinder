import Link from 'next/link';
import type { GuideId } from '@pathfinder/core';
import type { RouteStep } from '@/lib/client-api';
import { GUIDES, unusedGuides } from '@/lib/guide/guides';

/** The guides this Route has not used yet. */
export function MoreGuides({ guides, steps }: { guides: GuideId[]; steps: RouteStep[] }) {
  const unused = unusedGuides(guides, steps);
  if (unused.length === 0) return null;
  return (
    <section aria-labelledby="more-guides" className="mt-8 border-t border-hairline pt-5 print:hidden">
      <h2 id="more-guides" className="text-sm font-medium text-ink-soft">
        More steps you can add
      </h2>
      <p className="mt-1 flex flex-wrap gap-x-6">
        {unused.map(id => (
          <Link
            key={id}
            href={GUIDES[id].path}
            className="inline-block py-3 text-sm text-spruce underline underline-offset-2"
          >
            {GUIDES[id].offer}
          </Link>
        ))}
      </p>
    </section>
  );
}
