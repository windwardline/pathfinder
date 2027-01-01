'use client';

import { useEffect, useRef } from 'react';
import { RerouteRecord } from '@/lib/client-api';
import { summarizeReroute } from '@/lib/reroute-summary';
import { X } from 'lucide-react';

/**
 * The Reroute experience: after a confirmed change, say what it means for the
 * reader, from the structured Route Difference. Route History has the rest.
 */
export function RerouteSummary({
  reroute,
  onClose,
  onUndo,
}: {
  reroute: RerouteRecord;
  onClose: () => void;
  /** Offered when the change can be taken back in one tap. */
  onUndo?: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { title, rows } = summarizeReroute(reroute);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    dialog?.showModal();
    closeRef.current?.focus();
    return () => {
      if (dialog?.open) dialog.close();
      previouslyFocused?.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="reroute-title"
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 z-50 m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-ink/25 backdrop:backdrop-blur-[2px]"
    >
      <div
        className="flex min-h-full items-end justify-center p-4 sm:items-center"
        onClick={event => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <div className="w-full max-w-lg rounded-2xl border border-hairline bg-surface p-4 sm:p-6 text-ink shadow-xl">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-spruce">
                Your Route was updated
              </p>
              <h2 id="reroute-title" className="mt-1.5 font-serif text-2xl [overflow-wrap:anywhere]">
                {title}
              </h2>
            </div>
            <button
              ref={closeRef}
              onClick={onClose}
              aria-label="Close Reroute summary"
              className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-ink-faint transition-colors hover:bg-raised hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {rows.length > 0 && (
            <dl className="mt-6 space-y-4 text-sm">
              {rows.map(row => (
                <DiffSection key={row.label} label={row.label} tone={row.tone}>
                  <span className={row.label === 'Next' ? 'font-serif text-lg leading-snug' : undefined}>
                    {row.text}
                  </span>
                </DiffSection>
              ))}
            </dl>
          )}

          <button
            onClick={onClose}
            className="min-h-11 mt-7 w-full rounded-lg bg-spruce px-5 py-2.5 text-sm font-medium text-paper transition-opacity hover:opacity-90"
          >
            Back to your Route
          </button>
          {onUndo && (
            <button
              onClick={onUndo}
              className="min-h-11 mt-2 w-full rounded-lg px-5 py-2.5 text-sm text-ink-soft transition-colors hover:bg-raised hover:text-ink"
            >
              Undo
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}

function DiffSection({
  label,
  tone,
  children,
}: {
  label: string;
  tone?: 'spruce' | 'amber';
  children: React.ReactNode;
}) {
  return (
    <div className="gap-3 sm:flex">
      <dt
        className={
          tone === 'spruce'
            ? 'shrink-0 sm:w-36 text-xs font-medium uppercase tracking-wide text-spruce'
            : tone === 'amber'
              ? 'shrink-0 sm:w-36 text-xs font-medium uppercase tracking-wide text-amber'
              : 'shrink-0 sm:w-36 text-xs font-medium uppercase tracking-wide text-ink-faint'
        }
      >
        {label}
      </dt>
      <dd className="min-w-0 leading-relaxed [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}
