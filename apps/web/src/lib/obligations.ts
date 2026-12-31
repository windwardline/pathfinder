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
      const value = payload.value as {
        title: string;
        status: string;
        startAt: string;
        endAt?: string;
      };
      if (value.status !== 'ACTIVE') return [];
      return [{ id, title: value.title, startAt: value.startAt, endAt: value.endAt ?? null }];
    })
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt) || a.id.localeCompare(b.id));
}

/**
 * Obligations still ahead. One stays visible until its local day ends, so a
 * morning check-in does not vanish at 9:01. Runs in the browser, whose clock
 * knows the reader's time zone.
 */
export function obligationsAhead(obligations: RouteObligation[], now: Date): RouteObligation[] {
  const today = startOfLocalDay(now);
  return obligations.filter(item => Date.parse(item.endAt ?? item.startAt) >= today.getTime());
}

/** Obligations that start before the end of the next seven local days. */
export function obligationsThisWeek(obligations: RouteObligation[], now: Date): RouteObligation[] {
  const limit = startOfLocalDay(now);
  limit.setDate(limit.getDate() + 8);
  return obligationsAhead(obligations, now).filter(
    item => Date.parse(item.startAt) < limit.getTime()
  );
}

function startOfLocalDay(now: Date): Date {
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  return day;
}
