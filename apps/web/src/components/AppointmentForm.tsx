'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { toLocalInput } from '@/lib/local-time';
import { dayHasPassed } from '@/lib/obligations';

const input =
  'mt-1 min-h-11 w-full rounded-lg border border-hairline bg-paper px-3 py-2 text-base focus:border-spruce sm:text-sm';

/** What and when, for a new appointment or one being changed. */
export function AppointmentForm({
  start,
  save,
  onCancel,
  children,
}: {
  start?: { title: string; startAt: string };
  /** Throws an Error whose message is for the reader. */
  save: (title: string, when: Date) => Promise<void>;
  onCancel: () => void;
  children?: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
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
    try {
      await save(title, when);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'That did not work. Please try again.');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          What is it?
          <input
            name="title"
            autoFocus
            maxLength={120}
            defaultValue={start?.title}
            placeholder="Meet my probation officer"
            className={input}
          />
        </label>
        <label className="text-sm">
          When?
          <input
            name="when"
            type="datetime-local"
            defaultValue={start && toLocalInput(start.startAt)}
            className={input}
          />
        </label>
      </div>
      {problem && (
        <p role="alert" className="mt-3 text-sm font-medium text-brick">
          {problem}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-1 sm:gap-2">
        <button
          type="submit"
          disabled={busy}
          className="min-h-11 rounded-lg bg-spruce px-3 py-2 sm:px-4 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-60"
        >
          {busy ? 'Saving…' : 'Save appointment'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="min-h-11 rounded-lg px-2.5 py-2 text-sm text-ink-soft hover:bg-raised disabled:opacity-60"
        >
          Cancel
        </button>
        {children}
      </div>
    </form>
  );
}
