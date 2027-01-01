import type { RerouteRecord } from './client-api';

const TITLES: Record<string, string> = {
  FACT_CONFIRMED: 'You confirmed a fact',
  FACT_SUPERSEDED: 'A Fact was updated',
  FACT_REJECTED: 'A fact was rejected',
  DEADLINE_CHANGED: 'A deadline changed',
  MANUAL_REFRESH: 'Your Route was refreshed',
  FACT_EXPIRED: 'A Fact is no longer current',
};

export interface SummaryRow {
  label: string;
  text: string;
  tone?: 'spruce' | 'amber';
}

const names = (steps: Array<{ title: string }> = []) => steps.map(step => step.title).join(', ');

/** What a Reroute means for the reader. Route History keeps the complete record. */
export function summarizeReroute({ reason, difference }: RerouteRecord): {
  title: string;
  rows: SummaryRow[];
} {
  const { completed, added, removed, newFocus } = difference;
  const reopened = difference.reopened ?? [];
  const finished = reason === 'ACTION_COMPLETED' && completed.length > 0;
  const undone = reason === 'ACTION_REOPENED' && reopened.length > 0;
  // A step that comes or goes renumbers the rest. Only a change of order is news.
  const sameSteps = [completed, added, removed, reopened].every(list => list.length === 0);

  const rows: Array<SummaryRow | false> = [
    { label: 'Next', text: difference.focusActionChanged && newFocus ? newFocus.title : '' },
    { label: 'Completed', text: finished ? '' : names(completed) },
    { label: 'Back on your Route', text: undone ? '' : names(reopened) },
    {
      label: 'You can also do',
      text: names(difference.newlyAvailable.filter(step => step.actionId !== newFocus?.actionId)),
      tone: 'spruce',
    },
    { label: 'Became blocked', text: names(difference.newlyBlocked), tone: 'amber' },
    {
      label: 'Now waiting on',
      text: (difference.blockerChanges ?? [])
        .filter(change => change.newBlockedBy.some(name => !change.previousBlockedBy.includes(name)))
        .map(change => `${change.title}: ${change.newBlockedBy.join(', ')}`)
        .join('; '),
      tone: 'amber',
    },
    { label: 'Added to your Route', text: names(added) },
    { label: 'No longer on your Route', text: names(removed) },
    sameSteps && {
      label: 'Moved up',
      text: names(difference.moved.filter(step => step.toRank < step.fromRank)),
    },
    { label: 'Deadline changed', text: names(difference.deadlineChanges), tone: 'amber' },
    { label: 'Obligation changed', text: names(difference.obligationChanges), tone: 'amber' },
    { label: 'Limit changed', text: names(difference.constraintChanges), tone: 'amber' },
  ];

  return {
    title: finished
      ? `Done: ${names(completed)}`
      : undone
        ? `Back on your Route: ${names(reopened)}`
        : (TITLES[reason] ?? 'Your circumstances changed'),
    rows: rows.filter((row): row is SummaryRow => row !== false && row.text !== ''),
  };
}
