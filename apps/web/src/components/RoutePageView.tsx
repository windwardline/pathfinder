'use client';

import type { GuideId } from '@pathfinder/core';
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api, RerouteRecord } from '@/lib/client-api';
import { obligationsAhead } from '@/lib/obligations';
import { useRouteData } from '@/lib/use-route-data';
import { RouteStepList } from './RouteStepList';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { ObligationList } from './ObligationList';
import { RerouteSummary } from './RerouteSummary';
import { StatusBadge } from './StatusBadge';

/**
 * The Adaptive Route View: the complete Route in engine order with
 * progressive disclosure per step. Blocked is distinct from inactive; the
 * dependency graph itself is never exposed.
 */
export function RoutePageView({ guides = [] }: { guides?: GuideId[] }) {
  const { data, loading, error, refresh } = useRouteData();
  const [reopening, setReopening] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reroute, setReroute] = useState<RerouteRecord | null>(null);

  const reopen = async (actionId: string) => {
    setReopening(actionId);
    setActionError(null);
    try {
      const result = await api.reopenAction(actionId);
      await refresh();
      if (result.reroute) setReroute(result.reroute);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'The Action could not be reopened.');
    } finally {
      setReopening(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center" role="status" aria-label="Loading your Route">
        <Loader2 className="h-6 w-6 animate-spin text-ink-faint" />
      </div>
    );
  }
  if (error && !data) {
    return <ErrorState message={error} onRetry={refresh} />;
  }
  if (!data) return null;

  const { route, proposedCount } = data;
  const openCount = route.steps.filter(s => s.status !== 'COMPLETED').length;
  const completedCount = route.steps.length - openCount;

  return (
    <div>
      <header className="mb-5 md:mb-8">
        <p className="text-xs font-medium uppercase tracking-widest text-ink-faint">Route</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-3">
          <h1 className="font-serif text-[1.75rem] leading-tight tracking-tight md:text-4xl">Your complete Route</h1>
          {route.status === 'BLOCKED' && <StatusBadge status="BLOCKED" />}
        </div>
        {route.steps.length > 0 && (
          <p className="mt-2 text-sm text-ink-soft">
            {openCount} {openCount === 1 ? 'step' : 'steps'} ahead
            {completedCount > 0 && `, ${completedCount} completed`}. Ordered by the Route Engine —
            every step explains why it comes next.
          </p>
        )}
      </header>

      {error && (
        <p role="alert" className="mb-6 rounded-lg bg-amber-soft px-4 py-3 text-sm text-amber">
          {error} Your last valid Route is shown below.
        </p>
      )}

      {actionError && (
        <p role="alert" className="mb-6 rounded-lg bg-brick-soft px-4 py-3 text-sm text-brick">
          {actionError}
        </p>
      )}

      <ObligationList obligations={obligationsAhead(data.obligations, new Date())} />

      {route.status === 'EMPTY' ? (
        <EmptyState
          kind={proposedCount > 0 ? 'no-confirmed-facts' : 'no-facts'}
          onSeeded={refresh}
          guides={guides}
        />
      ) : (
        <RouteStepList
          steps={route.steps}
          guides={guides}
          reopening={reopening}
          onReopen={reopen}
        />
      )}

      {reroute && <RerouteSummary reroute={reroute} onClose={() => setReroute(null)} />}
    </div>
  );
}
