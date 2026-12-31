'use client';

import { useEffect, useRef } from 'react';
import { RerouteRecord } from '@/lib/client-api';
import { X } from 'lucide-react';

const REASON_LABELS: Record<string, string> = {
  FACT_CONFIRMED: 'You confirmed a fact',
  FACT_SUPERSEDED: 'A Fact was updated',
  FACT_REJECTED: 'A fact was rejected',
  ACTION_COMPLETED: 'You completed an Action',
  ACTION_REOPENED: 'You reopened an Action',
  DEADLINE_CHANGED: 'A deadline changed',
  MANUAL_REFRESH: 'Your Route was refreshed',
  FACT_EXPIRED: 'A Fact is no longer current',
};

/**
 * The Reroute experience: after a confirmed change, explain what changed,
 * why, what moved, what became blocked, and what became available — from the
 * structured Route Difference, never inferred client-side.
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
  const { difference } = reroute;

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
              <h2 id="reroute-title" className="mt-1.5 font-serif text-2xl">
                {REASON_LABELS[reroute.reason] ?? 'Your circumstances changed'}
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

          <dl className="mt-6 space-y-4 text-sm">
          {difference.focusActionChanged && difference.newFocus && (
            <DiffSection label="Your new Focus Action">
              <span className="font-serif text-base">{difference.newFocus.title}</span>
            </DiffSection>
          )}
          {difference.completed.length > 0 && (
            <DiffSection label="Completed">
              {difference.completed.map(s => s.title).join(', ')}
            </DiffSection>
          )}
          {(difference.reopened?.length ?? 0) > 0 && (
            <DiffSection label="Reopened">
              {difference.reopened?.map(s => s.title).join(', ')}
            </DiffSection>
          )}
          {difference.newlyAvailable.length > 0 && (
            <DiffSection label="Became available" tone="spruce">
              {difference.newlyAvailable.map(s => s.title).join(', ')}
            </DiffSection>
          )}
          {difference.newlyBlocked.length > 0 && (
            <DiffSection label="Became blocked" tone="amber">
              {difference.newlyBlocked.map(s => s.title).join(', ')}
            </DiffSection>
          )}
          {(difference.blockerChanges?.length ?? 0) > 0 && (
            <DiffSection label="Now waiting on" tone="amber">
              {difference.blockerChanges
                ?.map(change => `${change.title}: ${change.newBlockedBy.join(', ')}`)
                .join('; ')}
            </DiffSection>
          )}
          {difference.added.length > 0 && (
            <DiffSection label="Added to your Route">
              {difference.added.map(s => s.title).join(', ')}
            </DiffSection>
          )}
          {difference.removed.length > 0 && (
            <DiffSection label="No longer on your Route">
              {difference.removed.map(s => s.title).join(', ')}
            </DiffSection>
          )}
          {difference.moved.length > 0 && (
            <DiffSection label="Moved">
              {difference.moved.map(m => `${m.title} (#${m.fromRank} → #${m.toRank})`).join(', ')}
            </DiffSection>
          )}
          {difference.deadlineChanges?.length > 0 && (
            <DiffSection label="Deadline changed" tone="amber">
              {difference.deadlineChanges.map(change => change.title).join(', ')}
            </DiffSection>
          )}
          {difference.obligationChanges?.length > 0 && (
            <DiffSection label="Mandatory obligation changed" tone="amber">
              {difference.obligationChanges.map(change => change.title).join(', ')}
            </DiffSection>
          )}
          {difference.constraintChanges?.length > 0 && (
            <DiffSection label="Confirmed constraint changed" tone="amber">
              {difference.constraintChanges.map(change => change.title).join(', ')}
            </DiffSection>
          )}
          </dl>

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
      <dd className="min-w-0 leading-relaxed">{children}</dd>
    </div>
  );
}
