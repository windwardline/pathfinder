import type { Fact } from '../domain/Fact';
import type { AppointmentChange } from './AppointmentChange';
import { RouteVersion, RouteStepStatus } from './RouteVersion';

export interface RouteStepRef {
  actionId: string;
  title: string;
  reasonCodes: string[];
}

export interface MovedStep extends RouteStepRef {
  fromRank: number;
  toRank: number;
}

/** A step whose Fact was replaced by a correction. It is the same step, so it is never added or removed. */
export interface CorrectedStep extends RouteStepRef {
  /** Present when the title changed. */
  previousTitle?: string;
}

export interface DeadlineChange extends RouteStepRef {
  previousDeadline?: string;
  newDeadline?: string;
}

export interface ObligationChange extends RouteStepRef {
  wasMandatory: boolean;
  isMandatory: boolean;
}

export interface ConstraintChange extends RouteStepRef {
  addedConstraintIds: string[];
  removedConstraintIds: string[];
}

export interface BlockerChange extends RouteStepRef {
  previousBlockedBy: string[];
  newBlockedBy: string[];
}

/**
 * Structured Route Difference between two Route Versions. Powers the Reroute
 * explanation: what changed, what moved, what became blocked, what became
 * available. The client must never infer differences itself.
 */
export interface RouteDifference {
  focusActionChanged: boolean;
  previousFocus?: RouteStepRef;
  newFocus?: RouteStepRef;
  added: RouteStepRef[];
  removed: RouteStepRef[];
  newlyAvailable: RouteStepRef[];
  newlyBlocked: RouteStepRef[];
  completed: RouteStepRef[];
  /** Actions whose completion was withdrawn. */
  reopened: RouteStepRef[];
  corrected: CorrectedStep[];
  moved: MovedStep[];
  deadlineChanges: DeadlineChange[];
  obligationChanges: ObligationChange[];
  constraintChanges: ConstraintChange[];
  /** Actions still blocked, but now waiting on something else. */
  blockerChanges: BlockerChange[];
  /** Appointments are not steps, so they are compared from Facts and passed in. */
  appointmentChanges: AppointmentChange[];
  isMeaningful: boolean;
}

const ACTIONABLE = new Set([RouteStepStatus.FOCUS, RouteStepStatus.UPCOMING]);

/** Which Action each corrected Action became, read from what its replacement was derived from. */
export function correctedActions(before: Fact[], after: Fact[]): Map<string, string> {
  const actionIds = (facts: Fact[]) =>
    new Set(facts.filter(fact => fact.payload.key === 'ACTION').map(fact => fact.id));
  const was = actionIds(before);
  const is = actionIds(after);
  const corrections = new Map<string, string>();
  for (const fact of after) {
    if (!is.has(fact.id) || was.has(fact.id)) continue;
    const history = fact.provenanceHistory ?? (fact.provenance ? [fact.provenance] : []);
    for (const { derivedFromFactId } of history) {
      if (derivedFromFactId && was.has(derivedFromFactId) && !is.has(derivedFromFactId)) {
        corrections.set(derivedFromFactId, fact.id);
      }
    }
  }
  return corrections;
}

/** `corrections` maps an Action to the one that replaced it, so a corrected step is still one step. */
export function computeRouteDifference(
  prev: RouteVersion,
  next: RouteVersion,
  appointmentChanges: AppointmentChange[] = [],
  corrections: ReadonlyMap<string, string> = new Map()
): RouteDifference {
  const currentId = (id: string) => corrections.get(id) ?? id;
  const prevMap = new Map(prev.steps.map(s => [currentId(s.actionId), s]));
  const nextMap = new Map(next.steps.map(s => [s.actionId, s]));

  const ref = (s: { actionId: string; title: string; reasonCodes: string[] }): RouteStepRef => ({
    actionId: s.actionId,
    title: s.title,
    reasonCodes: s.reasonCodes,
  });

  const added = next.steps.filter(s => !prevMap.has(s.actionId)).map(ref);
  const removed = prev.steps.filter(s => !nextMap.has(currentId(s.actionId))).map(ref);

  const newlyAvailable: RouteStepRef[] = next.steps
    .filter(s => !prevMap.has(s.actionId) && ACTIONABLE.has(s.status))
    .map(ref);
  const newlyBlocked: RouteStepRef[] = next.steps
    .filter(step => !prevMap.has(step.actionId) && step.status === RouteStepStatus.BLOCKED)
    .map(ref);
  const completed: RouteStepRef[] = [];
  const reopened: RouteStepRef[] = [];
  const corrected: CorrectedStep[] = next.steps.flatMap(step => {
    const was = prevMap.get(step.actionId);
    if (!was || was.actionId === step.actionId) return [];
    return [{ ...ref(step), ...(was.title !== step.title ? { previousTitle: was.title } : {}) }];
  });
  const newTitles = new Map(corrected.map(step => [step.previousTitle, step.title]));
  const moved: MovedStep[] = [];
  const deadlineChanges: DeadlineChange[] = [];
  const obligationChanges: ObligationChange[] = [];
  const constraintChanges: ConstraintChange[] = [];
  const blockerChanges: BlockerChange[] = [];

  for (const nextStep of next.steps) {
    const prevStep = prevMap.get(nextStep.actionId);
    if (!prevStep) continue;

    const statusChanged = prevStep.status !== nextStep.status;
    if (prevStep.deadline !== nextStep.deadline) {
      deadlineChanges.push({
        ...ref(nextStep),
        previousDeadline: prevStep.deadline,
        newDeadline: nextStep.deadline,
      });
    }
    if (Boolean(prevStep.mandatoryObligation) !== Boolean(nextStep.mandatoryObligation)) {
      obligationChanges.push({
        ...ref(nextStep),
        wasMandatory: Boolean(prevStep.mandatoryObligation),
        isMandatory: Boolean(nextStep.mandatoryObligation),
      });
    }
    const previousConstraintIds = new Set(prevStep.constraintIds ?? []);
    const nextConstraintIds = new Set(nextStep.constraintIds ?? []);
    const addedConstraintIds = [...nextConstraintIds]
      .filter(id => !previousConstraintIds.has(id))
      .sort();
    const removedConstraintIds = [...previousConstraintIds]
      .filter(id => !nextConstraintIds.has(id))
      .sort();
    if (addedConstraintIds.length > 0 || removedConstraintIds.length > 0) {
      constraintChanges.push({
        ...ref(nextStep),
        addedConstraintIds,
        removedConstraintIds,
      });
    }
    if (
      prevStep.status === RouteStepStatus.BLOCKED &&
      nextStep.status === RouteStepStatus.BLOCKED &&
      // A renamed prerequisite is the same wait, and may sort into another place.
      JSON.stringify(prevStep.blockedBy.map(title => newTitles.get(title) ?? title).sort()) !==
        JSON.stringify([...nextStep.blockedBy].sort())
    ) {
      blockerChanges.push({
        ...ref(nextStep),
        previousBlockedBy: prevStep.blockedBy,
        newBlockedBy: nextStep.blockedBy,
      });
    }
    if (statusChanged && nextStep.status === RouteStepStatus.COMPLETED) {
      completed.push(ref(nextStep));
    } else if (statusChanged && prevStep.status === RouteStepStatus.COMPLETED) {
      reopened.push(ref(nextStep));
    } else if (
      statusChanged &&
      prevStep.status === RouteStepStatus.BLOCKED &&
      ACTIONABLE.has(nextStep.status)
    ) {
      newlyAvailable.push(ref(nextStep));
    } else if (
      statusChanged &&
      ACTIONABLE.has(prevStep.status) &&
      nextStep.status === RouteStepStatus.BLOCKED
    ) {
      newlyBlocked.push(ref(nextStep));
    } else if (prevStep.rank !== nextStep.rank) {
      moved.push({ ...ref(nextStep), fromRank: prevStep.rank, toRank: nextStep.rank });
    }
  }

  const previousFocusId = prev.focusActionId && currentId(prev.focusActionId);
  const focusActionChanged = previousFocusId !== next.focusActionId;
  const prevFocusStep = previousFocusId ? prevMap.get(previousFocusId) : undefined;
  const nextFocusStep = next.focusActionId ? nextMap.get(next.focusActionId) : undefined;

  const isMeaningful =
    focusActionChanged ||
    added.length > 0 ||
    removed.length > 0 ||
    newlyAvailable.length > 0 ||
    newlyBlocked.length > 0 ||
    completed.length > 0 ||
    reopened.length > 0 ||
    corrected.length > 0 ||
    moved.length > 0 ||
    deadlineChanges.length > 0 ||
    obligationChanges.length > 0 ||
    constraintChanges.length > 0 ||
    blockerChanges.length > 0 ||
    appointmentChanges.length > 0;

  return {
    focusActionChanged,
    previousFocus: prevFocusStep ? ref(prevFocusStep) : undefined,
    newFocus: nextFocusStep ? ref(nextFocusStep) : undefined,
    added,
    removed,
    newlyAvailable,
    newlyBlocked,
    completed,
    reopened,
    corrected,
    moved,
    deadlineChanges,
    obligationChanges,
    constraintChanges,
    blockerChanges,
    appointmentChanges,
    isMeaningful,
  };
}
