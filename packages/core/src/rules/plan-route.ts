import { FactStatus, type Fact, type FactPayload } from '../domain/Fact';
import { GraphVersion } from '../graph/GraphVersion';
import { RouteEngine } from '../routing/RouteEngine';
import type { RouteVersion } from '../routing/RouteVersion';
import { RoutingSnapshot } from '../routing/RoutingSnapshot';
import type { GuideMarker, GuideRecord } from './guide-record';
import type { GuideRoutePlan, PlannedStep } from './planner';

export interface StepText {
  title: string;
  why: string;
  bring: string[];
  goTo?: string;
  cost?: string;
  notes: string[];
}

/** The planner knows which steps apply. The app supplies the words. */
export type StepCopy = (step: PlannedStep, plan: GuideRoutePlan) => StepText;

export interface PlanFactOptions {
  rulebookVersion: string;
  planHash: string;
  now: Date;
  /** Receives a step key, `wait:<from>:<to>`, or `deadline`. */
  newId: (ref: string) => string;
}

/** Writes a plan as ordinary Confirmed Facts. Actions come first, so links always resolve. */
export function planToFacts(
  plan: GuideRoutePlan,
  copy: StepCopy,
  options: PlanFactOptions
): Fact[] {
  const ids = new Map(plan.steps.map(step => [step.key, options.newId(step.key)]));
  const marker = (step: PlannedStep): GuideMarker => ({
    guide: 'va-id',
    planHash: options.planHash,
    ruleId: step.rule.id,
  });
  const fact = (id: string, payload: FactPayload): Fact => ({
    id,
    status: FactStatus.Confirmed,
    payload,
    provenance: { source: 'verified_rule' },
    createdAt: options.now,
    updatedAt: options.now,
  });

  const actions = plan.steps.map(step => {
    const { title, ...text } = copy(step, plan);
    const guide: GuideRecord = {
      ...marker(step),
      stepKey: step.key,
      rulebookVersion: options.rulebookVersion,
      ...text,
      source: step.rule.source,
    };
    return fact(ids.get(step.key)!, {
      key: 'ACTION',
      value: {
        title,
        description: '',
        status: 'OPEN',
        // An office must act before the ID. The engine puts that ahead of gathering papers.
        ...(step.rule.kind !== 'gather' && step.key !== 'state-id'
          ? { routing: { blockerReduction: 1 } }
          : {}),
      },
      guide,
    });
  });
  const dependencies = plan.steps.flatMap(step =>
    step.dependsOn.map(from =>
      fact(options.newId(`wait:${from}:${step.key}`), {
        key: 'DEPENDENCY',
        value: { sourceId: ids.get(from)!, targetId: ids.get(step.key)!, type: 'BLOCKS' },
        guide: marker(step),
      })
    )
  );
  const goal = plan.steps.find(step => step.key === 'state-id');
  const deadline =
    plan.formLastDay && goal
      ? [
          fact(options.newId('deadline'), {
            key: 'DEADLINE',
            value: {
              title: 'Last day your prison form counts for an ID',
              dueAt: endOfDayInVirginia(plan.formLastDay),
              severity: 'HIGH',
              targetActionId: ids.get('state-id')!,
            },
            guide: marker(goal),
          }),
        ]
      : [];
  return [...actions, ...dependencies, ...deadline];
}

/** The Route Engine alone orders the steps, exactly as it does for a saved Route. */
export function routeForPlan(facts: Fact[]): RouteVersion {
  const id = 'guide';
  return RouteEngine.generateRoute(new RoutingSnapshot(id, new GraphVersion(id, facts), facts));
}

/** 11:59 PM in Virginia on the given day, as an instant. */
export function endOfDayInVirginia(day: string): string {
  const wanted = Date.parse(`${day}T23:59:00Z`);
  const offset = (instant: number) => {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
        .formatToParts(instant)
        .map(part => [part.type, part.value])
    );
    return (
      Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00Z`) -
      instant
    );
  };
  // Clocks change at 2 AM, so the offset five hours later is the one in force at 11:59 PM.
  return new Date(wanted - offset(wanted + 5 * 3_600_000)).toISOString();
}
