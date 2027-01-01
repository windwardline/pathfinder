import {
  VIRGINIA_ID,
  planGuide,
  planToFacts,
  routeForPlan,
  type Fact,
  type GuideAnswers,
  type GuideRecord,
  type PaperId,
  type RouteStep,
} from '@pathfinder/core';
import { sha256 } from '../integrity';
import type { AnswerErrors } from './answers';
import { kindNames, paperNames, stepCopy } from './copy';

export type GuideStep = Pick<RouteStep, 'actionId' | 'title' | 'unlocks' | 'deadline'> & {
  guide: GuideRecord;
};

export type GuideResult =
  | { kind: 'route'; steps: GuideStep[]; planHash: string; refusable: PaperId[] }
  | { kind: 'no-confirmed-way'; one: string[]; two: string[] }
  | { kind: 'not-covered' };

export type GuideValues = Record<string, string[]>;

export type GuideState =
  | { status: 'idle' }
  | { status: 'invalid'; errors: AnswerErrors; values: GuideValues }
  | {
      status: 'answered';
      answers: GuideAnswers;
      values: GuideValues;
      refused: PaperId[];
      result: GuideResult;
    };

export interface PlannedGuide {
  facts: Fact[];
  planHash: string;
  refusable: PaperId[];
}

/** The Facts a set of answers leads to, or why there are none. Pure: no database, no logs. */
export function planFor(
  answers: GuideAnswers,
  today: string,
  options: { now: Date; newId: (ref: string) => string; refused?: PaperId[] }
): PlannedGuide | Exclude<GuideResult, { kind: 'route' }> {
  const plan = planGuide(VIRGINIA_ID, answers, today);
  if (plan.kind === 'not-covered') return plan;
  if (plan.kind === 'no-confirmed-way') return { kind: plan.kind, ...openings([...answers.papers, ...(options.refused ?? [])]) };

  const planHash = sha256({
    version: VIRGINIA_ID.version,
    steps: plan.steps
      .map(step => ({ key: step.key, bring: step.bring, have: step.have }))
      .sort((a, b) => a.key.localeCompare(b.key)),
    formLastDay: plan.formLastDay,
    formProofDay: plan.formProofDay,
  });
  const relied = new Set(plan.steps.flatMap(step => [...step.bring, ...step.have]));
  return {
    facts: planToFacts(plan, stepCopy, {
      ...options,
      rulebookVersion: VIRGINIA_ID.version,
      planHash,
    }),
    planHash,
    refusable: answers.papers.filter(paper => relied.has(paper)),
  };
}

export function resultFor(
  answers: GuideAnswers,
  today: string,
  refused: PaperId[] = []
): GuideResult {
  const planned = planFor(answers, today, { now: new Date(0), newId: ref => ref, refused });
  if ('kind' in planned) return planned;
  return {
    kind: 'route',
    planHash: planned.planHash,
    refusable: planned.refusable,
    steps: stepsFrom(planned.facts),
  };
}

/** A guide's Facts as the steps a reader sees, in the Route Engine's order. */
export function stepsFrom(facts: Fact[]): GuideStep[] {
  return routeForPlan(facts).steps.map(({ actionId, title, unlocks, deadline, guide }) => {
    if (!guide) throw new Error('A guide step has no guide record.');
    return { actionId, title, unlocks, ...(deadline ? { deadline } : {}), guide };
  });
}

/** Papers that would get a birth certificate: one from the first list, or two from the second. */
function openings(held: PaperId[]): { one: string[]; two: string[] } {
  const named = (purpose: 'birth-primary' | 'birth-secondary') =>
    VIRGINIA_ID.uses
      .filter(use => use.purpose === purpose && !held.includes(use.paper))
      .filter(use => !use.kind || !VIRGINIA_ID.uses.some(
        other => other.kind === use.kind && held.includes(other.paper)
      ))
      .map(use => (use.kind ? kindNames[use.kind] : paperNames[use.paper].name))
      .filter((name, index, all) => all.indexOf(name) === index);
  return { one: named('birth-primary'), two: named('birth-secondary') };
}
