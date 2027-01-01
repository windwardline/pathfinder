'use client';

import { useState } from 'react';
import { api } from '@/lib/client-api';
import { keepFocus } from '@/lib/focus';

/** Shown for as long as a made-up person's Route is loaded, with the way out. */
export function DemonstrationBanner({ onCleared }: { onCleared: () => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const ask = (on: boolean) => {
    setAsking(on);
    keepFocus('made-up-person');
  };

  const clear = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await api.clearDemo();
      await onCleared();
      keepFocus();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'It could not be cleared. Please try again.');
      setBusy(false);
    }
  };

  const button = 'min-h-11 rounded-lg px-3 py-2 text-sm font-medium underline underline-offset-2 print:hidden';
  return (
    <aside
      id="made-up-person"
      aria-label="Made-up person"
      className="mb-6 rounded-xl bg-amber-soft px-4 py-2 text-sm leading-relaxed sm:px-5"
    >
      {asking ? (
        <>
          <p className="pt-2">
            This removes everything on this Route, including anything you added to it. You cannot
            undo it.
          </p>
          <div className="-ml-3">
            <button type="button" onClick={clear} disabled={busy} className={button}>
              {busy ? 'Clearing…' : 'Clear everything'}
            </button>
            <button type="button" onClick={() => ask(false)} disabled={busy} className={button}>
              Keep it
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <p>This Route belongs to a made-up person.</p>
          <button type="button" onClick={() => ask(true)} className={`${button} -ml-3`}>
            Clear it and start mine
          </button>
        </div>
      )}
      {problem && (
        <p role="alert" className="pb-2 font-medium text-brick">
          {problem}
        </p>
      )}
    </aside>
  );
}
