'use client';

import type { GuideId } from '@pathfinder/core';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { dueSoon } from '@/lib/due-soon';
import { obligationsThisWeek } from '@/lib/obligations';
import { useActionStatus } from '@/lib/use-action-status';
import { useRouteData } from '@/lib/use-route-data';
import { AddAppointment } from './AddAppointment';
import { DemonstrationBanner } from './DemonstrationBanner';
import { DueSoon } from './DueSoon';
import { FocusActionCard } from './FocusActionCard';
import { RerouteSummary } from './RerouteSummary';
import { EmptyState } from './EmptyState';
import { Loading } from './Loading';
import { ErrorState } from './ErrorState';
import { ObligationList } from './ObligationList';
import { FoodToday, foodStillOpen } from './guide/FoodToday';
import { MoreGuides } from './guide/MoreGuides';
import { PendingGuide } from './guide/PendingGuide';

/**
 * Today: the focused presentation of the Route — the Focus Action, its
 * explanation, and a short look at what's coming, without implying the Route
 * is limited to what's shown.
 */
export function TodayView({ guides = [] }: { guides?: GuideId[] }) {
  const { data, loading, error, refresh } = useRouteData();
  const status = useActionStatus(refresh);

  if (loading) {
    return <Loading label="Loading your Route" />;
  }

  if (error && !data) {
    return <ErrorState message={error} onRetry={refresh} />;
  }
  if (!data) return null;

  const { route, proposedCount } = data;
  const focus = route.steps.find(s => s.status === 'FOCUS');
  const now = new Date();
  const due = dueSoon(route.steps, now);
  const upNext = route.steps.filter(s => s.status === 'UPCOMING' && !due.includes(s)).slice(0, 3);

  return (
    <div>
      <header className="mb-5 md:mb-8">
        <h1 className="font-serif text-[1.75rem] leading-tight tracking-tight md:text-4xl">
          {focus ? 'What comes next' : 'Your Route'}
        </h1>
      </header>

      {error && (
        <p role="alert" className="mb-6 rounded-lg bg-amber-soft px-4 py-3 text-sm text-amber">
          {error} Your last valid Route is shown below.
        </p>
      )}
      {status.error && (
        <p role="alert" className="mb-6 rounded-lg bg-brick-soft px-4 py-3 text-sm text-brick">
          {status.error}
        </p>
      )}

      {data.demonstration && <DemonstrationBanner onCleared={refresh} />}

      <PendingGuide guides={guides} />

      {proposedCount > 0 && (
        <Link
          href="/facts"
          className="mb-6 flex items-center justify-between rounded-xl border border-amber/30 bg-amber-soft px-5 py-3.5 text-sm text-amber transition-opacity hover:opacity-90"
        >
          <span>
            {proposedCount} {proposedCount === 1 ? 'Fact' : 'Facts'} to check. Your Route does not
            use {proposedCount === 1 ? 'it' : 'them'} until you confirm{' '}
            {proposedCount === 1 ? 'it' : 'them'}.
          </span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </Link>
      )}

      <ObligationList obligations={obligationsThisWeek(data.obligations, now)} onChanged={refresh} />

      <DueSoon steps={due} now={now} />

      {route.status === 'EMPTY' && (
        <EmptyState
          kind={proposedCount > 0 ? 'no-confirmed-facts' : 'no-facts'}
          onSeeded={refresh}
          guides={guides}
        />
      )}
      {route.status === 'COMPLETED' && <EmptyState kind="route-completed" />}
      {route.status === 'BLOCKED' && (
        <EmptyState
          kind="route-blocked"
          blockedSteps={route.steps.filter(step => step.status === 'BLOCKED')}
        />
      )}

      {focus && (
        <>
          <FocusActionCard
            step={focus}
            completing={status.busy === focus.actionId}
            onComplete={status.complete}
            guides={guides}
          />

          {upNext.length > 0 && (
            <section aria-label="Coming up" className="mt-10">
              <h2 className="text-sm font-medium text-ink-soft">
                Coming up
              </h2>
              <ul className="mt-2 divide-y divide-hairline">
                {upNext.map(step => (
                  <li
                    key={step.actionId}
                    className="py-2.5 text-sm"
                  >
                    {step.title}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <p className="mt-4 text-sm">
            <Link href="/route" className="inline-flex min-h-11 items-center text-spruce underline underline-offset-2">
              See your complete Route
            </Link>
          </p>
        </>
      )}

      {foodStillOpen(route.steps) && (
        <div className="mt-8">
          <FoodToday />
        </div>
      )}

      <AddAppointment appointments={data.obligations} onSaved={refresh} />

      {route.status !== 'EMPTY' && !data.demonstration && (
        <MoreGuides guides={guides} steps={route.steps} />
      )}

      {status.reroute && (
        <RerouteSummary reroute={status.reroute} onClose={status.close} onUndo={status.undo} />
      )}
    </div>
  );
}
