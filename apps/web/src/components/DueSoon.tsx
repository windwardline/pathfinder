import Link from 'next/link';
import type { RouteStep } from '@/lib/client-api';
import { formatLocalDateTime } from '@/lib/local-time';

/** Near due dates, including those on steps that still have to wait. */
export function DueSoon({ steps, now }: { steps: RouteStep[]; now: Date }) {
  if (steps.length === 0) return null;
  return (
    <section aria-labelledby="due-soon" className="mb-6">
      <h2 id="due-soon" className="text-sm font-medium text-ink-soft">
        Due soon
      </h2>
      <ul className="mt-2 space-y-2">
        {steps.map(step => (
          <li
            key={step.actionId}
            className="rounded-lg border border-hairline bg-surface px-4 py-3 text-sm leading-relaxed [overflow-wrap:anywhere]"
          >
            <Link href="/route" className="font-medium text-ink underline-offset-2 hover:underline">
              {step.title}
            </Link>
            <p className="text-ink-soft">
              {Date.parse(step.deadline!) < now.getTime() ? 'This was due ' : 'Due '}
              <time dateTime={step.deadline} className="text-ink">
                {formatLocalDateTime(step.deadline!)}
              </time>
            </p>
            {step.blockedBy.length > 0 && (
              <p className="text-amber">Waiting on: {step.blockedBy.join(', ')}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
