import { FactStatus, type Fact, type FactPayload } from '../domain/Fact';
import { GraphVersion } from '../graph/GraphVersion';
import { RouteEngine } from '../routing/RouteEngine';
import type { RouteVersion } from '../routing/RouteVersion';
import { RoutingSnapshot } from '../routing/RoutingSnapshot';
import type { GuideMarker, GuideRecord } from './guide-record';
import type { GuideRoutePlan, PlannedStep } from './planner';
import type { GuideId, RuleSource } from './types';

export interface StepText {
  title: string;
  why: string;
  bring: string[];
  goTo?: string;
  cost?: string;
  notes: string[];
  todo?: string[];
  tell?: string[];
  link?: { label: string; url: string };
  form?: { label: string; url: string };
  notice?: string;
  alsoUnlocks?: string;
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

/** A step any guide has chosen, with its words. */
export interface StepDraft {
  key: string;
  ruleId: string;
  source: RuleSource;
  text: StepText;
  dependsOn: string[];
  /** An office must act before the rest can. The engine puts that ahead of other ready steps. */
  officeFirst: boolean;
  /** The office has set a date that only its letter shows. The engine puts that ahead of steps with no date. */
  officeTimeLimit?: boolean;
}

export interface DeadlineDraft {
  stepKey: string;
  title: string;
  dueAt: string;
}

/** Writes a guide's steps as ordinary Confirmed Facts. Actions come first, so links always resolve. */
export function stepsToFacts(
  guide: GuideId,
  drafts: StepDraft[],
  options: PlanFactOptions & { deadline?: DeadlineDraft }
): Fact[] {
  const ids = new Map(drafts.map(step => [step.key, options.newId(step.key)]));
  const marker = (step: StepDraft): GuideMarker => ({
    guide,
    planHash: options.planHash,
    ruleId: step.ruleId,
  });
  const fact = (id: string, payload: FactPayload): Fact => ({
    id,
    status: FactStatus.Confirmed,
    payload,
    provenance: { source: 'verified_rule' },
    createdAt: options.now,
    updatedAt: options.now,
  });

  const actions = drafts.map(step => {
    const { title, ...text } = step.text;
    const routing = {
      ...(step.officeFirst ? { blockerReduction: 1 } : {}),
      ...(step.officeTimeLimit ? { officeTimeLimit: true } : {}),
    };
    const record: GuideRecord = {
      ...marker(step),
      stepKey: step.key,
      rulebookVersion: options.rulebookVersion,
      ...text,
      source: step.source,
    };
    return fact(ids.get(step.key)!, {
      key: 'ACTION',
      value: {
        title,
        description: '',
        status: 'OPEN',
        ...(Object.keys(routing).length > 0 ? { routing } : {}),
      },
      guide: record,
    });
  });
  const dependencies = drafts.flatMap(step =>
    step.dependsOn.map(from =>
      fact(options.newId(`wait:${from}:${step.key}`), {
        key: 'DEPENDENCY',
        value: { sourceId: ids.get(from)!, targetId: ids.get(step.key)!, type: 'BLOCKS' },
        guide: marker(step),
      })
    )
  );
  const due = options.deadline;
  const dueStep = due && drafts.find(step => step.key === due.stepKey);
  const deadline =
    due && dueStep
      ? [
          fact(options.newId('deadline'), {
            key: 'DEADLINE',
            value: {
              title: due.title,
              dueAt: due.dueAt,
              severity: 'HIGH',
              targetActionId: ids.get(due.stepKey)!,
            },
            guide: marker(dueStep),
          }),
        ]
      : [];
  return [...actions, ...dependencies, ...deadline];
}

/** The ID guide's plan as Facts. Its goal is the ID, and the prison form can put a last day on it. */
export function planToFacts(
  plan: GuideRoutePlan,
  copy: StepCopy,
  options: PlanFactOptions
): Fact[] {
  const drafts = plan.steps.map(step => ({
    key: step.key,
    ruleId: step.rule.id,
    source: step.rule.source,
    text: copy(step, plan),
    dependsOn: step.dependsOn,
    officeFirst: step.rule.kind !== 'gather' && step.key !== 'state-id',
  }));
  return stepsToFacts('va-id', drafts, {
    ...options,
    ...(plan.formLastDay
      ? {
          deadline: {
            stepKey: 'state-id',
            title: 'Last day your prison form counts for an ID',
            dueAt: endOfDayInVirginia(plan.formLastDay),
          },
        }
      : {}),
  });
}

/** The Route Engine alone orders the steps, exactly as it does for a saved Route. */
export function routeForPlan(facts: Fact[]): RouteVersion {
  const id = 'guide';
  return RouteEngine.generateRoute(new RoutingSnapshot(id, new GraphVersion(id, facts), facts));
}

/** 11:59 PM in Virginia on the given day, as an instant. */
export function endOfDayInVirginia(day: string): string {
  return instantInVirginia(day, '23:59');
}

/** A time of day in Virginia, such as `10:00`, as an instant. Correct from 7 AM on. */
export function instantInVirginia(day: string, time: string): string {
  const wanted = Date.parse(`${day}T${time}:00Z`);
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
  // Clocks change at 2 AM, so the offset five hours later is the one in force at any time from 7 AM on.
  return new Date(wanted - offset(wanted + 5 * 3_600_000)).toISOString();
}
