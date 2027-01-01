'use client';

import type { GuideId } from '@pathfinder/core';
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { RouteStep } from '@/lib/client-api';
import { formatLocalDateTime } from '@/lib/local-time';
import { GuideDetails } from './guide/GuideDetails';
import { SavedGuideNote } from './guide/SavedGuideNote';
import { Reasons } from './Reasons';
import { StatusBadge } from './StatusBadge';
import { StepLimits } from './StepLimits';

/**
 * The Focus Action: title, why it comes next, what it unlocks, provenance
 * context, and the primary call to action. The client never chooses or
 * substitutes the Focus Action — it renders what the Route API returned.
 */
export function FocusActionCard({
  step,
  completing,
  onComplete,
  guides = [],
}: {
  step: RouteStep;
  completing: boolean;
  onComplete: (actionId: string) => void;
  /** Guides that can be opened from a step they wrote. */
  guides?: GuideId[];
}) {
  const [now] = useState(() => Date.now());
  // Where the step came from. Marking it done or putting it back is not a source.
  const provenanceSources = [
    ...new Set(
      step.provenance
        .filter(item => !['user_completion', 'user_reopening'].includes(item.source))
        .map(item => provenanceLabel(item.source))
    ),
  ];

  return (
    <article
      aria-labelledby="focus-action-title"
      className="rounded-2xl border border-hairline bg-surface px-4 py-5 sm:px-8 sm:py-7"
    >
      <StatusBadge status="FOCUS" />
      <h2
        id="focus-action-title"
        className="mt-2.5 font-serif text-2xl leading-tight [overflow-wrap:anywhere] md:text-4xl"
      >
        {step.title}
      </h2>
      {step.description && (
        <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-ink-soft">{step.description}</p>
      )}

      <h3 className="mt-5 font-serif text-base italic text-ink-soft">Why it comes next.</h3>
      <p className="mt-0.5 max-w-xl text-[15px] leading-relaxed">{step.guide?.why ?? step.explanation}</p>
      {step.unlocks.length > 0 && (
        <p className="mt-2 max-w-xl text-sm leading-relaxed">
          <span className="font-medium text-ink-soft">Unlocks:</span> {step.unlocks.join(', ')}
        </p>
      )}
      {step.deadline && (
        <p className="mt-2 text-sm leading-relaxed">
          <span className="font-medium text-ink-soft">Due:</span>{' '}
          <time dateTime={step.deadline}>{formatLocalDateTime(step.deadline)}</time>
        </p>
      )}
      <StepLimits limits={step.limits} />
      {step.mandatoryObligation && (
        <p className="mt-2 text-sm text-ink-soft">
          An appointment you must keep depends on this step.
        </p>
      )}
      {step.guide && <GuideDetails guide={step.guide} why={false} />}
      {step.guide && guides.includes(step.guide.guide) && (
        <SavedGuideNote
          guide={step.guide.guide}
          checkedOn={step.guide.source.checkedOn}
          deadline={step.deadline}
          now={now}
        />
      )}

      <button
        onClick={() => onComplete(step.actionId)}
        disabled={completing}
        className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg bg-spruce px-6 py-2.5 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-60"
      >
        {completing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Saving…
          </>
        ) : (
          'I did this'
        )}
      </button>

      <div className="mt-4 flex flex-wrap items-start gap-x-4 border-t border-hairline pt-1 text-[13px] text-ink-soft">
        {provenanceSources.length > 0 && (
          <p className="py-3">From {provenanceSources.join(', ')}</p>
        )}
        <Reasons codes={step.reasonCodes} />
      </div>
    </article>
  );
}

function provenanceLabel(source: string): string {
  const labels: Record<string, string> = {
    ai_extraction: 'text you pasted',
    user_input: 'information you entered',
    user_confirmation: 'your confirmation',
    verified_rule: 'an official rule',
    seed_demonstration: 'a made-up example',
  };
  return labels[source] ?? source.replaceAll('_', ' ');
}
