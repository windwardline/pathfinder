'use client';

import type { GuideId } from '@pathfinder/core';
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Loader2 } from 'lucide-react';
import { obligationsAhead } from '@/lib/obligations';
import { useActionStatus } from '@/lib/use-action-status';
import { useRouteData } from '@/lib/use-route-data';
import { DemonstrationBanner } from './DemonstrationBanner';
import { RouteStepList } from './RouteStepList';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { ObligationList } from './ObligationList';
import { RerouteSummary } from './RerouteSummary';
import { MoreGuides } from './guide/MoreGuides';
import { StatusBadge } from './StatusBadge';

/**
 * The Adaptive Route View: the complete Route in engine order with
 * progressive disclosure per step. Blocked is distinct from inactive; the
 * dependency graph itself is never exposed.
 */
export function RoutePageView({ guides = [] }: { guides?: GuideId[] }) {
  const { data, loading, error, refresh } = useRouteData();
  const status = useActionStatus(refresh);
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    // Paper has nothing to tap, so every step opens before it prints.
    const open = () => flushSync(() => setPrinting(true));
    const close = () => setPrinting(false);
    window.addEventListener('beforeprint', open);
    window.addEventListener('afterprint', close);
    return () => {
      window.removeEventListener('beforeprint', open);
      window.removeEventListener('afterprint', close);
    };
  }, []);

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
        <div className="mt-1.5 flex flex-wrap items-center gap-3">
          <h1 className="font-serif text-[1.75rem] leading-tight tracking-tight md:text-4xl">Your complete Route</h1>
          {route.status === 'BLOCKED' && <StatusBadge status="BLOCKED" />}
        </div>
        {route.steps.length > 0 && (
          <p className="mt-2 text-sm text-ink-soft">
            {openCount} {openCount === 1 ? 'step' : 'steps'} ahead
            {completedCount > 0 && `, ${completedCount} done`}.
          </p>
        )}
        {openCount > 0 && (
          <button
            type="button"
            onClick={() => window.print()}
            className="mt-3 min-h-11 rounded-lg border border-hairline bg-surface px-4 py-2 text-sm font-medium hover:bg-raised print:hidden"
          >
            Print my route
          </button>
        )}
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

      <ObligationList obligations={obligationsAhead(data.obligations, new Date())} onChanged={refresh} />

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
          printing={printing}
          busy={status.busy}
          onComplete={status.complete}
          onReopen={status.reopen}
        />
      )}

      {route.status !== 'EMPTY' && !data.demonstration && (
        <MoreGuides guides={guides} steps={route.steps} />
      )}

      {status.reroute && (
        <RerouteSummary reroute={status.reroute} onClose={status.close} onUndo={status.undo} />
      )}
    </div>
  );
}
