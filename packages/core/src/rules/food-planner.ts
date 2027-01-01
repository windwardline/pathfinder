import { isOverdue } from './review';
import type { FoodRulebook, FoodStepKey, FoodStepRule } from './virginia-food';

/** Papers that can show an office who someone is. */
export const FOOD_PAPERS = [
  'prison-form',
  'photo-id',
  'work-school-id',
  'health-card',
  'ssn-card',
  'birth-certificate',
  'pay-stub',
] as const;
export type FoodPaper = (typeof FOOD_PAPERS)[number];

export type FoodAnswers =
  /** Not a citizen, or not sure. */
  | { citizen: 'no' }
  | { citizen: 'yes'; staying: 'inside' }
  /** A program that gives most meals and is not treatment, or they are not sure. */
  | { citizen: 'yes'; staying: 'program'; treatment: 'no' }
  | FoodApplicant;

/** Someone who can apply now, alone or through a treatment program's staff. */
export type FoodApplicant = (
  | { staying: 'housed' | 'no-address' }
  | { staying: 'program'; treatment: 'yes' }
) & {
  citizen: 'yes';
  money: 'under-150' | 'rent-over' | 'neither' | 'unsure';
  identity: FoodPaper[];
  ssnKnown: boolean;
};

export interface FoodPlannedStep {
  key: FoodStepKey;
  rule: FoodStepRule;
  dependsOn: FoodStepKey[];
  officeFirst: boolean;
  /** The office's letter sets a date, and help stops or is refused after it. */
  officeTimeLimit: boolean;
  /** The oldest check date among this step's rules, when any is past review. */
  overdue?: string;
}

export type FoodPlan = { kind: 'route'; steps: FoodPlannedStep[] } | { kind: 'legal-aid' };

const FIRST: FoodStepKey[] = ['apply-snap', 'apply-with-staff', 'ask-program'];
const APPLIED: FoodStepKey[] = ['apply-snap', 'apply-with-staff'];

/** What each step waits on, when that step is in the route. */
const WAITS_ON: Partial<Record<FoodStepKey, FoodStepKey[]>> = {
  'find-person': APPLIED,
  'ask-ssn': APPLIED,
  interview: [...APPLIED, 'find-person'],
  'send-papers': ['interview', 'ask-ssn'],
  'three-months': ['send-papers'],
};

function stepsFor(answers: Exclude<FoodAnswers, { citizen: 'no' }>): FoodStepKey[] {
  if (answers.staying === 'inside') return ['medicaid-inside'];
  if (answers.staying === 'program' && answers.treatment === 'no') {
    return ['ask-program', 'ask-medicaid'];
  }
  return [
    answers.staying === 'program' ? 'apply-with-staff' : 'apply-snap',
    'ask-medicaid',
    ...(answers.identity.length === 0 ? (['find-person'] as const) : []),
    'interview',
    ...(answers.ssnKnown ? [] : (['ask-ssn'] as const)),
    'send-papers',
    'three-months',
  ];
}

/**
 * Chooses which steps apply. It never orders them for display: the Route Engine
 * does that from `dependsOn`.
 */
export function planFood(book: FoodRulebook, answers: FoodAnswers, today: string): FoodPlan {
  if (answers.citizen === 'no') return { kind: 'legal-aid' };
  const keys = stepsFor(answers);
  return {
    kind: 'route',
    steps: keys.map(key => {
      const rule = book.steps.find(step => step.key === key);
      if (!rule) throw new Error(`The food rulebook has no rule for ${key}.`);
      const late = [rule, ...book.uses.filter(use => rule.restsOn.includes(use.id))]
        .filter(item => isOverdue(item, today))
        .map(item => item.source.checkedOn)
        .sort();
      return {
        key,
        rule,
        dependsOn: (WAITS_ON[key] ?? []).filter(other => keys.includes(other)),
        officeFirst: FIRST.includes(key),
        officeTimeLimit: key === 'send-papers',
        ...(late.length > 0 ? { overdue: late[0] } : {}),
      };
    }),
  };
}
