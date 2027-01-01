'use client';

import { useState } from 'react';
import { api, type RouteObligation } from '@/lib/client-api';
import { keepFocus } from '@/lib/focus';
import { formatLocalDateTime } from '@/lib/local-time';
import { AppointmentForm } from './AppointmentForm';

/**
 * Confirmed Obligations beside the Route. They are commitments, not steps: the
 * Route Engine still owns the sequence, and this list never reorders it.
 */
export function ObligationList({
  obligations,
  onChanged,
}: {
  obligations: RouteObligation[];
  onChanged: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [status, setStatus] = useState('');

  const finish = (focusId: string, message = '') => {
    setEditing(null);
    setStatus(message);
    keepFocus(focusId);
  };

  const saved = (
    <p role="status" className="text-sm text-ink-soft">
      {status}
    </p>
  );
  if (obligations.length === 0) return status ? <div className="mb-8">{saved}</div> : null;
  return (
    <section aria-labelledby="obligations-heading" className="mb-8">
      <h2 id="obligations-heading" className="text-sm font-medium text-ink-soft">
        Your appointments
      </h2>
      <ul className="mt-3 space-y-2">
        {obligations.map(item => (
          <li key={item.id} className="rounded-lg border border-hairline bg-surface text-sm">
            {editing === item.id ? (
              <div className="p-4">
                <AppointmentForm
                  start={item}
                  onSaved={async ({ id }) => {
                    await onChanged();
                    finish(`change-${id}`, 'Saved.');
                  }}
                  onCancel={() => finish(`change-${item.id}`)}
                >
                  <TakeOff
                    factId={item.id}
                    onDone={async () => {
                      await onChanged();
                      finish('obligations-heading', `Taken off: ${item.title}`);
                    }}
                  />
                </AppointmentForm>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 py-1 pl-4 pr-1.5">
                <div className="min-w-0 py-2 sm:flex sm:flex-1 sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-x-4">
                  <span className="[overflow-wrap:anywhere]">{item.title}</span>
                  <time dateTime={item.startAt} className="block text-[13px] text-ink-soft">
                    {formatLocalDateTime(item.startAt, { weekday: true })}
                  </time>
                </div>
                <button
                  type="button"
                  id={`change-${item.id}`}
                  onClick={() => {
                    setEditing(item.id);
                    setStatus('');
                  }}
                  aria-label={`Change: ${item.title}`}
                  className="min-h-11 shrink-0 rounded-md px-2.5 text-[13px] text-spruce underline underline-offset-2 hover:bg-raised print:hidden"
                >
                  Change
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {saved}
    </section>
  );
}

/** Two taps, because the record of it cannot be brought back. */
function TakeOff({ factId, onDone }: { factId: string; onDone: () => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const press = async () => {
    if (!asking) {
      setAsking(true);
      return;
    }
    setBusy(true);
    try {
      await api.expireFact(factId);
      await onDone();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'That did not work. Please try again.');
      setBusy(false);
    }
  };

  return (
    <>
      {asking && (
        <p role="status" className="w-full text-sm">
          Take this appointment off? You cannot undo it.
        </p>
      )}
      <button
        type="button"
        onClick={press}
        disabled={busy}
        className="min-h-11 rounded-lg px-2.5 py-2 text-sm text-brick hover:bg-brick-soft disabled:opacity-60"
      >
        {asking ? 'Yes, take it off' : 'Take it off'}
      </button>
      {problem && (
        <p role="alert" className="w-full text-sm font-medium text-brick">
          {problem}
        </p>
      )}
    </>
  );
}
