import type { FactPayload } from './client-api';

/** What each kind of Fact is called on screen. */
export const FACT_TYPE_LABELS: Record<Exclude<FactPayload['key'], 'DEPENDENCY'>, string> = {
  ACTION: 'Step',
  GOAL: 'Goal',
  REQUIREMENT: 'Needed first',
  OBLIGATION: 'Appointment',
  CONSTRAINT: 'Limit',
  DEADLINE: 'Due date',
  BLOCKER: 'In the way',
};

/** Preserve all route-affecting structure while changing only user-facing copy. */
export function buildFactCorrectionPayload(
  payload: FactPayload,
  correction: string,
  context = '',
  /** Omit to keep the current link; pass an empty string to remove it. */
  resolutionActionId?: string,
  /** A new date, for an Obligation or a Deadline. */
  when?: string
): FactPayload {
  const wording = correction.trim();
  if (!wording) throw new Error('A correction is required.');
  const value = { ...payload.value };

  if (['REQUIREMENT', 'CONSTRAINT', 'BLOCKER'].includes(payload.key)) {
    value.description = wording;
  } else {
    value.title = wording;
  }
  if (payload.key === 'ACTION') {
    value.description = context.trim();
    // Completion is server-owned: confirming carries over the current status.
    value.status = 'OPEN';
  }
  if (when && payload.key === 'DEADLINE') value.dueAt = when;
  if (when && payload.key === 'OBLIGATION') {
    if (value.startAt && value.endAt) {
      const length = Date.parse(value.endAt) - Date.parse(value.startAt);
      value.endAt = new Date(Date.parse(when) + length).toISOString();
    }
    value.startAt = when;
  }
  if (resolutionActionId) value.resolutionActionId = resolutionActionId;
  else if (resolutionActionId === '') delete value.resolutionActionId;

  return { ...payload, value };
}

/** The Actions a domain Fact holds back. */
export function affectedActionIds({ key, value }: FactPayload): string[] {
  if (key === 'CONSTRAINT') return value.targetActionIds ?? [];
  if (key === 'OBLIGATION') return value.conflictActionIds ?? [];
  return value.targetActionId ? [value.targetActionId] : [];
}

/** Whether this Fact blocks an Action, and so needs another Action to resolve it. */
export function canLinkResolution(payload: FactPayload): boolean {
  if (!['REQUIREMENT', 'CONSTRAINT', 'BLOCKER', 'OBLIGATION'].includes(payload.key)) return false;
  if (payload.key === 'REQUIREMENT' && payload.value.hardness !== 'HARD') return false;
  return affectedActionIds(payload).length > 0;
}
