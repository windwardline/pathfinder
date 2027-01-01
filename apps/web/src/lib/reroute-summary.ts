import type { AppointmentChange } from '@pathfinder/core';
import type { RerouteRecord } from './client-api';
import { formatLocalDateTime } from './local-time';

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

/** One appointment's change, in the reader's own time. Call only in the browser. */
export function describeAppointment({ title, previousTitle, previousStart, newStart }: AppointmentChange) {
  const day = (iso: string) => formatLocalDateTime(iso, { weekday: true });
  if (!newStart) return 'Taken off';
  if (!previousStart) return `Added for ${day(newStart)}`;
  return [
    previousTitle && previousTitle !== title ? `Was called ${previousTitle}` : '',
    previousStart !== newStart ? `Moved from ${day(previousStart)} to ${day(newStart)}` : '',
  ]
    .filter(Boolean)
    .join('. ');
}

export const and = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

/** Each step that got a new title, as in: “Aply” is now “Apply”. */
export const renames = (steps: Array<{ title: string; previousTitle?: string }> = []) =>
  steps.flatMap(step => (step.previousTitle ? [`${step.previousTitle} is now ${step.title}`] : []));

const names = (steps: Array<{ title: string }> = []) => steps.map(step => step.title).join(', ');

/** What a Reroute means for the reader. Route History keeps the complete record. */
export function summarizeReroute({ reason, difference }: RerouteRecord): {
  title: string;
  rows: SummaryRow[];
} {
  const { completed, added, removed, newFocus } = difference;
  const reopened = difference.reopened ?? [];
  const appointments = difference.appointmentChanges ?? [];
  const finished = reason === 'ACTION_COMPLETED' && completed.length > 0;
  const undone = reason === 'ACTION_REOPENED' && reopened.length > 0;
  // A step that comes or goes renumbers the rest. Only a change of order is news.
  const sameSteps = [completed, added, removed, reopened].every(list => list.length === 0);

  const rows: Array<SummaryRow | false> = [
    ...appointments.map(change => ({ label: change.title, text: describeAppointment(change) })),
    { label: 'Next', text: difference.focusActionChanged && newFocus ? newFocus.title : '' },
    { label: 'Renamed', text: renames(difference.corrected).join('; ') },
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
        .map(change => `${change.title} waits for ${and(change.newBlockedBy)}`)
        .join('; '),
      tone: 'amber',
    },
    { label: 'Added to your Route', text: names(added) },
    { label: 'No longer on your Route', text: names(removed) },
    sameSteps && {
      label: 'Moved up',
      text: names(difference.moved.filter(step => step.toRank < step.fromRank)),
    },
    {
      label: 'Due date',
      text: difference.deadlineChanges
        .map(
          ({ title, newDeadline }) =>
            `${title}: ${newDeadline ? formatLocalDateTime(newDeadline) : 'none now'}`
        )
        .join('; '),
      tone: 'amber',
    },
    { label: 'Affected by an appointment', text: names(difference.obligationChanges), tone: 'amber' },
    { label: 'Limit changed', text: names(difference.constraintChanges), tone: 'amber' },
  ];

  const shown = rows.filter((row): row is SummaryRow => row !== false && row.text !== '');
  // A correction that changed neither a title nor the order still gets an answer.
  const updated = shown.length === 0 && names(difference.corrected);

  return {
    title: finished
      ? `Done: ${names(completed)}`
      : undone
        ? `Back on your Route: ${names(reopened)}`
        : appointments.some(change => change.previousStart && change.newStart)
          ? 'Your appointment changed'
          : (TITLES[reason] ?? 'Your circumstances changed'),
    rows: updated ? [{ label: 'Updated', text: updated }] : shown,
  };
}
