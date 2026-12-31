'use client';

import { useState } from 'react';
import { TopoBackdrop } from './TopoBackdrop';
import { UnresolvedHint } from './UnresolvedHint';
import { cn } from '@/lib/utils';
import { api } from '@/lib/client-api';
import {
  DEMONSTRATION_SCENARIO_CATALOG,
  DemonstrationScenarioId,
} from '@/lib/demo-scenario-catalog';
import type { RouteStep } from '@/lib/client-api';
import type { GuideId } from '@pathfinder/core';

/**
 * Differentiated empty states. An empty screen is an invitation to act, and
 * "no facts yet" must never look like "all done" or "something failed."
 */
export function EmptyState({
  kind,
  onSeeded,
  blockedSteps = [],
  guides = [],
}: {
  kind: 'no-facts' | 'no-confirmed-facts' | 'route-completed' | 'route-blocked';
  onSeeded?: () => void;
  blockedSteps?: RouteStep[];
  /** The guides that are open. */
  guides?: GuideId[];
}) {
  const food = guides.includes('va-food');
  const id = guides.includes('va-id');
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);
  const [scenarioId, setScenarioId] = useState<DemonstrationScenarioId>('SD-001');

  const scenario = DEMONSTRATION_SCENARIO_CATALOG.find(item => item.id === scenarioId);

  const seed = async () => {
    setSeeding(true);
    setSeedError(null);
    try {
      await api.seedDemo(scenarioId);
      onSeeded?.();
    } catch (e) {
      setSeedError(e instanceof Error ? e.message : 'Loading the scenario failed.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-hairline bg-surface px-4 py-8 text-center sm:px-8 sm:py-12">
      <TopoBackdrop className="pointer-events-none absolute inset-0 h-full w-full text-spruce" />
      <div className="relative">
        {kind === 'no-facts' && (
          <>
            <h2 className="font-serif text-2xl">
              {food
                ? 'Start with food, or with what you know'
                : id
                  ? 'Start with your ID, or with what you know'
                  : 'Your Route starts with a fact'}
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-soft">
              Add what you know, such as a court date, a job offer, or a supervision schedule, and
              confirm it. Pathfinder shows what comes next, why it comes next, and what it unlocks.
            </p>
            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {food && (
                <a
                  href="/virginia-food"
                  className="inline-flex min-h-11 items-center rounded-lg bg-spruce px-5 py-2.5 text-sm font-medium text-paper transition-opacity hover:opacity-90"
                >
                  Get food in Virginia
                </a>
              )}
              {id && (
                <a
                  href="/virginia-id"
                  className={cn(
                    'inline-flex min-h-11 items-center rounded-lg px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-90',
                    food ? 'border border-hairline bg-surface' : 'bg-spruce text-paper'
                  )}
                >
                  Get your Virginia ID
                </a>
              )}
              <a
                href="/facts"
                className={cn(
                  'inline-flex min-h-11 items-center rounded-lg px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-90',
                  food || id ? 'border border-hairline bg-surface' : 'bg-spruce text-paper'
                )}
              >
                Add your first facts
              </a>
            </div>
            <details className="mx-auto mt-8 max-w-md border-t border-hairline pt-2 text-left">
              <summary className="min-h-11 cursor-pointer py-3 text-sm text-ink-soft">
                Try it with a made-up person first
              </summary>
              <label htmlFor="demonstration-scenario" className="block text-[13px] font-medium text-ink-soft">
                Demonstration scenario
              </label>
              <select
                id="demonstration-scenario"
                value={scenarioId}
                onChange={event => setScenarioId(event.target.value as DemonstrationScenarioId)}
                className="mt-1.5 min-h-11 w-full rounded-lg border border-hairline bg-paper px-3 py-2.5 text-base focus:border-spruce sm:text-sm"
              >
                {DEMONSTRATION_SCENARIO_CATALOG.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">{scenario?.objective}</p>
              <p className="mt-2 rounded-lg bg-raised px-3 py-2 text-[13px] leading-relaxed text-ink-soft">
                <span className="font-medium text-ink">Next:</span> {scenario?.nextStep}
              </p>
              <button
                type="button"
                onClick={seed}
                disabled={seeding}
                className="mt-3 min-h-11 rounded-lg border border-hairline bg-surface px-5 py-2.5 text-sm text-ink-soft transition-colors hover:bg-raised disabled:opacity-60"
              >
                {seeding ? 'Loading scenario…' : 'Load the demonstration scenario'}
              </button>
            </details>
            {seedError && <p role="alert" className="mt-4 text-sm text-brick">{seedError}</p>}
          </>
        )}

        {kind === 'no-confirmed-facts' && (
          <>
            <h2 className="font-serif text-2xl">Your Proposed Facts are ready for review</h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-soft">
              Your Route stays empty until you decide which Proposed Facts are accurate. Review
              them first; only Confirmed Facts can shape what comes next.
            </p>
            <a
              href="/facts"
              className="min-h-11 mt-8 inline-flex items-center rounded-lg bg-spruce px-5 py-2.5 text-sm font-medium text-paper transition-opacity hover:opacity-90"
            >
              Review Proposed Facts
            </a>
          </>
        )}

        {kind === 'route-completed' && (
          <>
            <h2 className="font-serif text-2xl">Every Action on your Route is complete</h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-soft">
              When circumstances change, add and confirm new facts — your Route will
              recalculate and explain what changed.
            </p>
            <a
              href="/facts"
              className="min-h-11 mt-8 inline-flex items-center rounded-lg bg-spruce px-5 py-2.5 text-sm font-medium text-paper transition-opacity hover:opacity-90"
            >
              Add new facts
            </a>
          </>
        )}

        {kind === 'route-blocked' && (
          <>
            <h2 className="font-serif text-2xl">Your Route is blocked right now</h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-soft">
              No Action is currently available. These confirmed conditions need attention before
              your Route can move forward.
            </p>
            {blockedSteps.length > 0 && (
              <ul className="mx-auto mt-6 max-w-xl space-y-3 text-left">
                {blockedSteps.map(step => (
                  <li key={step.actionId} className="rounded-xl border border-hairline bg-paper/80 px-4 py-3">
                    <p className="text-sm font-medium text-ink">{step.title}</p>
                    <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{step.explanation}</p>
                    {step.blockedBy.length > 0 && (
                      <p className="mt-2 text-[13px] text-amber">
                        Next resolvable condition: {step.blockedBy.join(', ')}
                      </p>
                    )}
                    <UnresolvedHint step={step} />
                    {step.provenance.length > 0 && (
                      <p className="mt-2 text-[13px] text-ink-faint">
                        Supported by {step.provenance.map(item => item.source.replaceAll('_', ' ')).join(', ')}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <a
              href="/facts"
              className="min-h-11 mt-8 inline-flex items-center rounded-lg bg-spruce px-5 py-2.5 text-sm font-medium text-paper transition-opacity hover:opacity-90"
            >
              Review or update Confirmed Facts
            </a>
          </>
        )}
      </div>
    </div>
  );
}
