import {
  VIRGINIA_FOOD,
  planFood,
  stepsToFacts,
  type Fact,
  type FoodAnswers,
} from '@pathfinder/core';
import { sha256 } from '../integrity';
import { stepsFrom, type GuideStep, type GuideValues } from '../guide/result';
import type { FoodErrors } from './answers';
import { foodStepText } from './copy';

export type FoodResult = { kind: 'route'; steps: GuideStep[] } | { kind: 'legal-aid' };

export type FoodState =
  | { status: 'idle' }
  | { status: 'invalid'; errors: FoodErrors; values: GuideValues }
  | { status: 'answered'; answers: FoodAnswers; values: GuideValues; result: FoodResult };

/** The Facts a set of answers leads to, or null for no route. Pure: no database, no logs. */
export function planFoodRoute(
  answers: FoodAnswers,
  today: string,
  options: { now: Date; newId: (ref: string) => string }
): { facts: Fact[]; planHash: string } | null {
  const plan = planFood(VIRGINIA_FOOD, answers, today);
  if (plan.kind !== 'route') return null;
  const drafts = plan.steps.map(step => ({
    key: step.key,
    ruleId: step.rule.id,
    source: step.rule.source,
    text: foodStepText(step, answers),
    dependsOn: step.dependsOn,
    officeFirst: step.officeFirst,
    officeTimeLimit: step.officeTimeLimit,
  }));
  // The words carry the answers' effect, except a review warning, which is not a new plan.
  const planHash = sha256({
    version: VIRGINIA_FOOD.version,
    steps: plan.steps.map(step => foodStepText({ ...step, overdue: undefined }, answers)),
  });
  return {
    planHash,
    facts: stepsToFacts('va-food', drafts, {
      ...options,
      rulebookVersion: VIRGINIA_FOOD.version,
      planHash,
    }),
  };
}

export function foodResultFor(answers: FoodAnswers, today: string): FoodResult {
  const planned = planFoodRoute(answers, today, { now: new Date(0), newId: ref => ref });
  return planned ? { kind: 'route', steps: stepsFrom(planned.facts) } : { kind: 'legal-aid' };
}
