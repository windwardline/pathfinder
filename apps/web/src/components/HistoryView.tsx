'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api, HistoryEntry } from '@/lib/client-api';
import { describeHistory } from '@/lib/history-summary';
import { ErrorState } from './ErrorState';

/**
 * Route History: the chronological record of Reroute Events. Each says what
 * happened and what came next, with the rest of its Route Difference folded.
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
          Nothing has changed yet. Finish a step or confirm a fact, and the change shows up here.
        </p>
      ) : (
        <ol className="divide-y divide-hairline rounded-xl border border-hairline bg-surface">
          {(history ?? []).map(entry => (
            <Entry key={entry.id} entry={entry} />
          ))}
        </ol>
      )}
    </div>
  );
}

function Entry({ entry }: { entry: HistoryEntry }) {
  const { headline, next, rest } = describeHistory(entry);
  return (
    <li className="px-4 py-3.5 sm:px-5">
      <time dateTime={entry.createdAt} className="text-[13px] text-ink-faint">
        {new Date(entry.createdAt).toLocaleString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        })}
      </time>
      <h2 className="mt-0.5 text-[15px] leading-snug [overflow-wrap:anywhere]">{headline}</h2>
      {next && (
        <p className="mt-1 text-sm leading-relaxed text-ink-soft [overflow-wrap:anywhere]">
          Next: {next}
        </p>
      )}
      {!entry.difference && (
        <p className="mt-1 text-sm text-ink-faint">The details are no longer available.</p>
      )}
      {rest.length > 0 && (
        <details className="-mb-2 text-sm">
          <summary className="min-h-11 w-fit cursor-pointer py-3 text-[13px] text-ink-soft">
            What else changed
          </summary>
          <dl className="space-y-1 pb-3 leading-relaxed text-ink-soft [overflow-wrap:anywhere]">
            {rest.map((row, index) => (
              <div key={index}>
                <dt className="inline">{row.label}: </dt>
                <dd className="inline text-ink">{row.text}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </li>
  );
}
