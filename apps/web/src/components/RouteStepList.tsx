'use client';

import type { GuideId } from '@pathfinder/core';
import { useState } from 'react';
import { ChevronDown, Lock } from 'lucide-react';
import { RouteStep } from '@/lib/client-api';
import { formatLocalDateTime } from '@/lib/local-time';
import { GuideDetails } from './guide/GuideDetails';
import { SavedGuideNote } from './guide/SavedGuideNote';
import { StatusBadge } from './StatusBadge';
import { UnresolvedHint } from './UnresolvedHint';
import { cn } from '@/lib/utils';

interface ChangeProps {
  /** The step being changed, if any. */
  busy: string | null;
  onReopen: (actionId: string) => void;
}

/**
 * The Route, drawn as a trail: a vertical route line with a marker per step.
 * Order comes from the Route Engine and is never rearranged client-side.
 */
export function RouteStepList({
  steps,
  guides = [],
  printing = false,
  onComplete,
  ...change
}: {
  steps: RouteStep[];
  guides?: GuideId[];
  /** Opens every step, for paper. */
  printing?: boolean;
  onComplete: (actionId: string) => void;
} & ChangeProps) {
  const incomplete = steps.filter(s => s.status !== 'COMPLETED');
  const completed = steps.filter(s => s.status === 'COMPLETED');

  return (
    <div>
      <ol className="relative ml-2.5 pl-6 sm:ml-4 sm:pl-8">
        {/* The route line */}
        <span
          aria-hidden="true"
          className="route-line absolute bottom-4 left-0 top-4 w-0.5 rounded-full"
        />
        {incomplete.map(step => (
          <RouteStepItem
            key={step.actionId}
            step={step}
            guides={guides}
            printing={printing}
            busy={change.busy}
            onComplete={onComplete}
          />
        ))}
      </ol>

      {completed.length > 0 && <CompletedGroup steps={completed} {...change} />}
    </div>
  );
}

function RouteStepItem({
  step,
  guides,
  printing,
  busy,
  onComplete,
}: {
  step: RouteStep;
  guides: GuideId[];
  printing: boolean;
  busy: string | null;
  onComplete: (actionId: string) => void;
}) {
  const [now] = useState(() => Date.now());
  const [chosen, setOpen] = useState(step.status === 'FOCUS');
  const open = chosen || printing;
  const isFocus = step.status === 'FOCUS';
  const isBlocked = step.status === 'BLOCKED';

  return (
    <li className="relative break-inside-avoid pb-4 last:pb-2 sm:pb-6">
      {/* Trail marker */}
      <span
        aria-hidden="true"
        className={cn(
          'absolute top-1.5 flex items-center justify-center rounded-full border-2',
          isFocus
            ? 'focus-marker -left-[34px] sm:-left-[42px] h-5 w-5 border-spruce bg-spruce'
            : isBlocked
              ? '-left-[31px] h-3.5 w-3.5 border-hairline bg-paper sm:-left-[39px]'
              : '-left-[31px] h-3.5 w-3.5 border-spruce bg-paper sm:-left-[39px]'
        )}
      />

      <div
        className={cn(
          'rounded-xl border bg-surface transition-colors',
          isFocus ? 'border-spruce/25' : 'border-hairline'
        )}
      >
        <button
          onClick={() => setOpen(v => !v)}
          aria-expanded={open}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left sm:px-5"
        >
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1">
            {isBlocked && <Lock className="h-3.5 w-3.5 shrink-0 text-amber" aria-hidden="true" />}
            <span
              className={cn(
                'text-[15px] leading-snug [overflow-wrap:anywhere]',
                isFocus ? 'font-serif text-lg' : isBlocked ? 'text-ink-soft' : 'text-ink'
              )}
            >
              {step.title}
            </span>
            <StatusBadge status={step.status} />
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              'h-4 w-4 shrink-0 text-ink-faint transition-transform',
              open && 'rotate-180'
            )}
          />
        </button>

        {open && (
          <div className="border-t border-hairline px-4 pb-4 pt-3 sm:px-5">
            {step.description && (
              <p className="text-sm leading-relaxed text-ink-soft">{step.description}</p>
            )}
            <p className="mt-2 text-sm leading-relaxed">
              <span className="font-serif italic text-ink-soft">Why it comes next. </span>
              {step.guide?.why ?? step.explanation}
            </p>
            {step.guide && <GuideDetails guide={step.guide} why={false} />}
            {step.guide && guides.includes(step.guide.guide) && (
              <SavedGuideNote
                guide={step.guide.guide}
                checkedOn={step.guide.source.checkedOn}
                deadline={step.deadline}
                now={now}
              />
            )}
            {step.deadline && (
              <p className="mt-2 text-sm text-ink-soft">
                Confirmed Deadline:{' '}
                <time dateTime={step.deadline} className="text-ink">
                  {formatLocalDateTime(step.deadline)}
                </time>
              </p>
            )}
            {step.blockedBy.length > 0 && (
              <p className="mt-2 text-sm text-ink-soft">
                Waiting on: <span className="text-ink">{step.blockedBy.join(', ')}</span>
              </p>
            )}
            <UnresolvedHint step={step} />
            {step.unlocks.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="text-[13px] font-medium text-ink-soft">Unlocks:</span>
                {step.unlocks.map(title => (
                  <span
                    key={title}
                    className="rounded-full bg-spruce-soft px-2.5 py-0.5 text-xs text-spruce-ink"
                  >
                    {title}
                  </span>
                ))}
              </div>
            )}
            {!isBlocked && (
              <button
                type="button"
                onClick={() => onComplete(step.actionId)}
                disabled={busy !== null}
                aria-label={`I did this: ${step.title}`}
                className="mt-3 min-h-11 rounded-lg border border-spruce/40 px-4 py-2 text-sm font-medium text-spruce-ink hover:bg-spruce-soft disabled:opacity-50 print:hidden"
              >
                {busy === step.actionId ? 'Saving…' : 'I did this'}
              </button>
            )}
            <details className="mt-1 text-[13px] text-ink-faint print:hidden">
              <summary className="min-h-11 cursor-pointer py-3">Reason codes</summary>
              <p className="font-mono text-xs tracking-wide [overflow-wrap:anywhere]">
                {step.reasonCodes.join(' · ')}
              </p>
            </details>
          </div>
        )}
      </div>
    </li>
  );
}

function CompletedGroup({
  steps,
  busy,
  onReopen,
}: { steps: RouteStep[] } & ChangeProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className="ml-2.5 mt-2 pl-6 sm:ml-4 sm:pl-8">
      <button
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
        className="flex min-h-11 items-center gap-2 text-sm text-ink-soft hover:text-ink"
      >
        <ChevronDown
          aria-hidden="true"
          className={cn('h-4 w-4 transition-transform', open && 'rotate-180')}
        />
        {steps.length} done
      </button>
      {open && (
        <ul className="mt-3 space-y-2">
          {steps.map(step => (
            <li
              key={step.actionId}
              className="flex items-center justify-between gap-4 rounded-lg border border-hairline bg-surface px-4 py-1.5 text-sm"
            >
              <span className="min-w-0 text-ink-faint line-through decoration-hairline">
                {step.title}
              </span>
              <button
                onClick={() => onReopen(step.actionId)}
                disabled={busy !== null}
                aria-label={`Not done: ${step.title}`}
                className="min-h-11 shrink-0 rounded-md px-2 py-1.5 text-[13px] text-ink-soft hover:bg-raised hover:text-ink disabled:opacity-50"
              >
                {busy === step.actionId ? 'Saving…' : 'Not done'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
