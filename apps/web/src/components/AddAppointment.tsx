'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client-api';
import { keepFocus } from '@/lib/focus';
import { dayHasPassed, obligationsThisWeek } from '@/lib/obligations';

const input =
  'mt-1 min-h-11 w-full rounded-lg border border-hairline bg-paper px-3 py-2 text-base focus:border-spruce sm:text-sm';

/** What and when. The person types it and presses Save, which is the confirmation. */
export function AddAppointment({ onSaved }: { onSaved: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<'soon' | 'later' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const close = () => {
    setOpen(false);
    keepFocus('add-appointment');
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title')).trim();
    const when = new Date(String(form.get('when')));
    if (!title || Number.isNaN(when.getTime())) {
      setProblem('Say what it is, and pick a date and time.');
      return;
    }
    if (dayHasPassed(when, new Date())) {
      setProblem('This date has passed. Check it.');
      return;
    }
    setBusy(true);
    setProblem(null);
    let proposed = false;
    try {
      const startAt = when.toISOString();
      const { fact } = await api.proposeFact({
        key: 'OBLIGATION',
        value: { title, status: 'ACTIVE', startAt },
      });
      proposed = true;
      await api.confirmFact(fact.id);
      await onSaved();
      const shown = obligationsThisWeek([{ id: fact.id, title, startAt, endAt: null }], new Date());
      setSaved(shown.length > 0 ? 'soon' : 'later');
      close();
    } catch (e) {
      setProblem(
        proposed
          ? 'It was saved but not confirmed. Open Facts to confirm it.'
          : e instanceof Error
            ? e.message
            : 'That did not work. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-6 print:hidden">
      {!open && (
        <button
          type="button"
          id="add-appointment"
          onClick={() => {
            setOpen(true);
            setSaved(null);
          }}
          className="min-h-11 text-sm text-spruce underline underline-offset-2"
        >
          Add an appointment
        </button>
      )}
      <p role="status" className="text-sm text-ink-soft">
        {saved === 'soon' && 'Saved.'}
        {saved === 'later' && (
          <>
            Saved. It is on your{' '}
            <Link href="/route" className="inline-block py-3 text-spruce underline underline-offset-2">
              Route page
            </Link>{' '}
            and will show here the week before.
          </>
        )}
      </p>
      {open && (
        <form onSubmit={save} noValidate className="rounded-xl border border-hairline bg-surface p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              What is it?
              <input
                name="title"
                autoFocus
                maxLength={120}
                placeholder="Meet my probation officer"
                className={input}
              />
            </label>
            <label className="text-sm">
              When?
              <input name="when" type="datetime-local" className={input} />
            </label>
          </div>
          {problem && (
            <p role="alert" className="mt-3 text-sm font-medium text-brick">
              {problem}
            </p>
          )}
          <div className="mt-3 flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="min-h-11 rounded-lg bg-spruce px-4 py-2 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-60"
            >
              {busy ? 'Saving…' : 'Save appointment'}
            </button>
            <button
              type="button"
              onClick={close}
              className="min-h-11 rounded-lg px-4 py-2 text-sm text-ink-soft hover:bg-raised"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
