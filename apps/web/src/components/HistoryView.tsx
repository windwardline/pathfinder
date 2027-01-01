'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api, HistoryEntry } from '@/lib/client-api';
import { describeAppointment } from '@/lib/reroute-summary';
import { ErrorState } from './ErrorState';

const REASON_LABELS: Record<string, string> = {
  FACT_CONFIRMED: 'Fact confirmed',
  FACT_SUPERSEDED: 'Fact updated',
  FACT_REJECTED: 'Fact rejected',
  ACTION_COMPLETED: 'Action completed',
  ACTION_REOPENED: 'Action reopened',
  DEADLINE_CHANGED: 'Due date changed',
  MANUAL_REFRESH: 'Route refreshed',
  FACT_EXPIRED: 'Fact no longer current',
};

/**
 * Route History: the chronological record of Reroute Events, each with its
 * structured Route Difference.
 */
export function HistoryView() {
  const [history, setHistory] = useState<HistoryEntry[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const result = await api.getHistory();
      setHistory(result.history);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Route History could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .getHistory()
      .then(result => {
        if (cancelled) return;
        setHistory(result.history);
        setError(null);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : 'Route History could not be loaded.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center" role="status" aria-label="Loading Route History">
        <Loader2 className="h-6 w-6 animate-spin text-ink-faint" />
      </div>
    );
  }
  if (error && !history) {
    return <ErrorState message={error} onRetry={refresh} />;
  }

  return (
    <div>
      <header className="mb-5 md:mb-8">
        <h1 className="font-serif text-[1.75rem] leading-tight tracking-tight md:text-4xl">
          How your Route has changed
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
          Each change to your steps and appointments, newest first.
        </p>
      </header>

      {(history ?? []).length === 0 ? (
        <p className="rounded-xl border border-dashed border-hairline px-5 py-8 text-center text-sm text-ink-faint">
          No Reroutes yet. When you confirm a fact or complete an Action, the change shows up
          here.
        </p>
      ) : (
        <ol className="space-y-4">
          {(history ?? []).map(entry => (
            <li key={entry.id} className="rounded-xl border border-hairline bg-surface px-5 py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-sm font-medium">
                  {REASON_LABELS[entry.triggerReason] ?? entry.triggerReason}
                </h2>
                <time
                  dateTime={entry.createdAt}
                  className="text-[13px] text-ink-faint"
                >
                  {new Date(entry.createdAt).toLocaleString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </time>
              </div>

              {entry.difference ? (
                <ul className="mt-2.5 space-y-1 text-sm text-ink-soft">
                  {entry.difference.appointmentChanges?.map(change => (
                    <li key={change.title}>
                      <span className="text-ink">{change.title}</span>: {describeAppointment(change)}
                    </li>
                  ))}
                  {entry.difference.focusActionChanged && entry.difference.newFocus && (
                    <li>
                      Focus Action changed to{' '}
                      <span className="text-ink">{entry.difference.newFocus.title}</span>
                    </li>
                  )}
                  {entry.difference.completed.length > 0 && (
                    <li>Completed: {entry.difference.completed.map(s => s.title).join(', ')}</li>
                  )}
                  {(entry.difference.reopened?.length ?? 0) > 0 && (
                    <li>Reopened: {entry.difference.reopened?.map(s => s.title).join(', ')}</li>
                  )}
                  {entry.difference.newlyAvailable.length > 0 && (
                    <li className="text-spruce">
                      Became available:{' '}
                      {entry.difference.newlyAvailable.map(s => s.title).join(', ')}
                    </li>
                  )}
                  {entry.difference.newlyBlocked.length > 0 && (
                    <li className="text-amber">
                      Now waiting: {entry.difference.newlyBlocked.map(s => s.title).join(', ')}
                    </li>
                  )}
                  {entry.difference.blockerChanges?.map(change => (
                    <li key={change.actionId} className="text-amber">
                      {change.title} now waits for: {change.newBlockedBy.join(', ')}
                    </li>
                  ))}
                  {entry.difference.added.length > 0 && (
                    <li>Added: {entry.difference.added.map(s => s.title).join(', ')}</li>
                  )}
                  {entry.difference.removed.length > 0 && (
                    <li>Removed: {entry.difference.removed.map(s => s.title).join(', ')}</li>
                  )}
                  {entry.difference.moved.length > 0 && (
                    <li>
                      Moved:{' '}
                      {entry.difference.moved
                        .map(item => `${item.title} (#${item.fromRank} → #${item.toRank})`)
                        .join(', ')}
                    </li>
                  )}
                  {entry.difference.deadlineChanges?.length > 0 && (
                    <li>
                      Due date changed: {entry.difference.deadlineChanges.map(item => item.title).join(', ')}
                    </li>
                  )}
                  {entry.difference.obligationChanges?.length > 0 && (
                    <li>
                      Affected by an appointment:{' '}
                      {entry.difference.obligationChanges.map(item => item.title).join(', ')}
                    </li>
                  )}
                  {entry.difference.constraintChanges?.length > 0 && (
                    <li>
                      Limit changed:{' '}
                      {entry.difference.constraintChanges.map(item => item.title).join(', ')}
                    </li>
                  )}
                </ul>
              ) : (
                <p className="mt-2.5 text-sm text-ink-faint">
                  The details of this Reroute are no longer available.
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
