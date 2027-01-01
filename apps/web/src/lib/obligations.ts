import type { RouteObligation } from './client-api';

interface StoredFact {
  id: string;
  payload: { key: string; value?: unknown };
}

/** Confirmed, active Obligations, soonest first. Pass only Confirmed Facts. */
export function activeObligations(confirmedFacts: StoredFact[]): RouteObligation[] {
  return confirmedFacts
    .flatMap(({ id, payload }) => {
      if (payload.key !== 'OBLIGATION') return [];
      const { title, status, startAt, endAt } = (payload.value ?? {}) as Record<string, unknown>;
      if (typeof title !== 'string' || !isTime(startAt) || (endAt != null && !isTime(endAt))) {
        console.error(`Skipping Obligation ${id}: its value is unreadable`);
        return [];
      }
      return status === 'ACTIVE' ? [{ id, title, startAt, endAt: endAt ?? null }] : [];
    })
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt) || a.id.localeCompare(b.id));
}

/**
 * Obligations still ahead. One stays visible until its local day ends, so a
 * morning check-in does not vanish at 9:01. Runs in the browser, whose clock
 * knows the reader's time zone.
 */
export function obligationsAhead(obligations: RouteObligation[], now: Date): RouteObligation[] {
  return obligations.filter(item => !dayHasPassed(new Date(item.endAt ?? item.startAt), now));
}

/** Whether a moment is on a local day that is already over. */
export function dayHasPassed(when: Date, now: Date): boolean {
  return when.getTime() < startOfLocalDay(now).getTime();
}

/** Obligations for today and the next seven local days. */
export function obligationsThisWeek(obligations: RouteObligation[], now: Date): RouteObligation[] {
  const limit = startOfLocalDay(now);
  limit.setDate(limit.getDate() + 8);
  return obligationsAhead(obligations, now).filter(
    item => Date.parse(item.startAt) < limit.getTime()
  );
}

function isTime(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function startOfLocalDay(now: Date): Date {
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  return day;
}
