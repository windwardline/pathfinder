import type { HistoryEntry, StepRef } from './client-api';
import { formatLocalDateTime } from './local-time';
import { and, describeAppointment, renames } from './reroute-summary';

const EVENTS: Record<string, string> = {
  FACT_CONFIRMED: 'You confirmed a fact',
  FACT_SUPERSEDED: 'A Fact was updated',
  FACT_REJECTED: 'A fact was rejected',
  ACTION_COMPLETED: 'A step was finished',
  ACTION_REOPENED: 'A step was put back',
  DEADLINE_CHANGED: 'A due date changed',
  MANUAL_REFRESH: 'Your Route was refreshed',
  FACT_EXPIRED: 'A Fact is no longer current',
};

interface Row {
  label: string;
  items: string[];
}

const titles = (steps: StepRef[] = []) => steps.map(step => step.title);

/** Two names and a count once a list is longer than three. */
const shorten = (items: string[]) =>
  items.length > 3 ? `${items[0]}, ${items[1]}, and ${items.length - 2} more` : items.join(', ');

/**
 * One line for each Reroute: what happened, then what came next. Everything else
 * the Route Difference holds goes in `rest`. Call only in the browser, whose
 * clock knows the reader's time zone.
 */
export function describeHistory({
  triggerReason,
  difference,
}: Pick<HistoryEntry, 'triggerReason' | 'difference'>): {
  headline: string;
  next?: string;
  rest: Array<{ label: string; text: string }>;
} {
  const event = EVENTS[triggerReason] ?? 'Your Route changed';
  if (!difference) return { headline: event, rest: [] };

  const next = difference.focusActionChanged ? difference.newFocus : undefined;
  const added = new Set(difference.added.map(step => step.actionId));
  const known = (steps: StepRef[]) => steps.filter(step => !added.has(step.actionId));
  // A finished step has no place in the order, so its number changing is not news.
  const moved = difference.moved.filter(step => !step.reasonCodes.includes('ALREADY_COMPLETED'));

  const rows: Row[] = [
    { label: 'Done', items: titles(difference.completed) },
    { label: 'Back on your Route', items: titles(difference.reopened) },
    ...(difference.appointmentChanges ?? []).map(change => ({
      label: change.title,
      items: [describeAppointment(change)],
    })),
    { label: 'Renamed', items: renames(difference.corrected) },
    { label: 'Added', items: titles(difference.added) },
    { label: 'No longer on your Route', items: titles(difference.removed) },
    ...(difference.deadlineChanges ?? []).map(({ title, newDeadline }) => ({
      label: `Due date for ${title}`,
      items: [newDeadline ? formatLocalDateTime(newDeadline) : 'none now'],
    })),
    {
      label: 'Now waiting',
      items: titles(known(difference.newlyBlocked)),
    },
    {
      label: 'Still waiting',
      items: (difference.blockerChanges ?? [])
        .filter(change => !difference.newlyBlocked?.some(step => step.actionId === change.actionId))
        .map(change => `${change.title} (for ${and(change.newBlockedBy)})`),
    },
    {
      label: 'Now ready',
      items: titles(known(difference.newlyAvailable).filter(step => step.actionId !== next?.actionId)),
    },
    { label: 'Affected by an appointment', items: titles(difference.obligationChanges) },
    { label: 'Limit changed', items: titles(difference.constraintChanges) },
    { label: 'Moved up', items: titles(moved.filter(step => step.toRank < step.fromRank)) },
    { label: 'Moved down', items: titles(moved.filter(step => step.toRank > step.fromRank)) },
  ].filter(row => row.items.length > 0);

  // A change of order alone is described by the event that caused it.
  const first = rows[0]?.label.startsWith('Moved') ? undefined : rows[0];
  return {
    headline: first ? `${first.label}: ${shorten(first.items)}` : event,
    ...(next ? { next: next.title } : {}),
    rest: rows
      .filter(row => row !== first || row.items.length > 3)
      .map(row => ({ label: row.label, text: row.items.join(', ') })),
  };
}
