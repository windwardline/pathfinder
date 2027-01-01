import type { RouteObligation } from '@/lib/client-api';
import { formatLocalDateTime } from '@/lib/local-time';

/**
 * Confirmed Obligations beside the Route. They are commitments, not steps: the
 * Route Engine still owns the sequence, and this list never reorders it.
 */
export function ObligationList({ obligations }: { obligations: RouteObligation[] }) {
  if (obligations.length === 0) return null;
  return (
    <section aria-labelledby="obligations-heading" className="mb-8">
      <h2
        id="obligations-heading"
        className="text-xs font-medium uppercase tracking-widest text-ink-faint"
      >
        Your Obligations
      </h2>
      <ul className="mt-3 space-y-2">
        {obligations.map(item => (
          <li
            key={item.id}
            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-lg border border-hairline bg-surface px-4 py-3 text-sm"
          >
            <span className="min-w-0 [overflow-wrap:anywhere]">{item.title}</span>
            <time dateTime={item.startAt} className="text-[13px] text-ink-soft">
              {formatLocalDateTime(item.startAt, { weekday: true })}
            </time>
          </li>
        ))}
      </ul>
    </section>
  );
}
