import { addDays } from './dates';
import { isOverdue } from './review';
import {
  PAPER_IDS,
  type AnyOf,
  type Need,
  type PaperId,
  type PaperUse,
  type Purpose,
  type RuleMeta,
  type Rulebook,
  type StepKey,
  type StepRule,
} from './types';

export interface GuideAnswers {
  /** Papers held, including `ssn-known` and `relative-with-id` when they apply. */
  papers: PaperId[];
  /** The date printed on the prison form. Undefined when the person does not know it. */
  formIssuedOn?: string;
  releasedOn?: string;
  born: 'virginia' | 'other-state' | 'outside-us';
}

export type StepFlag =
  | 'form-over-120-days'
  | 'form-date-unknown'
  | 'release-date-unknown'
  | 'rule-overdue';

export interface PlannedStep {
  key: StepKey;
  rule: StepRule;
  dependsOn: StepKey[];
  /** Papers held, or given by a step in `dependsOn`. */
  bring: PaperId[];
  /** For `gather-address`: address proofs the person already holds. */
  have: PaperId[];
  flags: StepFlag[];
}

export interface GuideRoutePlan {
  kind: 'route';
  steps: PlannedStep[];
  /** Set only when the ID application relies on the prison form. */
  formLastDay?: string;
  /** The last day the prison form counts as one of two address proofs, when it is one. */
  formProofDay?: string;
}

export type GuidePlan =
  | GuideRoutePlan
  | { kind: 'no-confirmed-way'; missing: Purpose[] }
  | { kind: 'not-covered' };

const GOAL: StepKey = 'state-id';
const FORM_DAYS = 120;

/**
 * The earlier of 120 days from issue and from release. The statute counts from
 * release. Only DMV's draft form counts from issue, so with both dates that one
 * is a caution. With no release date it can be too late, because a probation
 * officer may issue the form after release: `release-date-unknown` warns the
 * reader. Unknown without an issue date.
 */
export function formLastDay(issuedOn?: string, releasedOn?: string): string | undefined {
  if (!issuedOn) return undefined;
  const from = releasedOn && releasedOn < issuedOn ? releasedOn : issuedOn;
  return addDays(from, FORM_DAYS);
}

/**
 * Chooses which steps apply. It never orders them for display: the Route Engine
 * does that from `dependsOn`. A step counts only when the papers it needs are
 * held or come from a step already reached, so steps cannot wait on each other.
 */
export function planGuide(book: Rulebook, answers: GuideAnswers, today: string): GuidePlan {
  if (answers.born === 'outside-us') return { kind: 'not-covered' };

  const inForce = (rule: RuleMeta) =>
    rule.effectiveFrom <= today && (!rule.effectiveTo || today <= rule.effectiveTo);
  const uses = book.uses.filter(inForce);
  const steps = book.steps.filter(inForce);
  const goal = steps.find(step => step.key === GOAL);
  const optional = steps.filter(step => step.key !== GOAL && isOffered(step.key, answers.born));
  const held = [...new Set(answers.papers)];
  const lastDay = formLastDay(answers.formIssuedOn, answers.releasedOn);

  const plans = goal
    ? minimalReaching(optional, chosen => reach(chosen, goal, held, uses, today, lastDay))
        .map(chosen => describePlan(chosen, goal, held, uses, today, lastDay, Boolean(answers.releasedOn)))
    : [];
  if (plans.length === 0) {
    return { kind: 'no-confirmed-way', missing: ['birth-primary', 'birth-secondary'] };
  }
  return plans.sort(comparePlans)[0];
}

function isOffered(key: StepKey, born: GuideAnswers['born']): boolean {
  if (key === 'birth-certificate-other-state') return born === 'other-state';
  if (key.startsWith('birth-certificate-')) return born === 'virginia';
  return true;
}

/** Whether a use counts on the day the papers would be shown. */
function usableOn(use: PaperUse, day: string, lastDay: string | undefined): boolean {
  return use.validDays === undefined || (lastDay !== undefined && day <= lastDay);
}

function meets(requires: AnyOf[], papers: Iterable<PaperId>, uses: PaperUse[]): boolean {
  const available = new Set(papers);
  const counts = new Map<Purpose, number>();
  const counted = new Set<string>();
  for (const use of uses) {
    const once = use.kind && `${use.purpose}:${use.kind}`;
    if (available.has(use.paper) && !(once && counted.has(once))) {
      if (once) counted.add(once);
      counts.set(use.purpose, (counts.get(use.purpose) ?? 0) + use.fills);
    }
  }
  const met = (need: Need) => (counts.get(need.purpose) ?? 0) >= need.count;
  return requires.every(anyOf => anyOf.some(needs => needs.every(met)));
}

interface Reached {
  step: StepRule;
  /** The day we allow for reaching this step. */
  day: string;
  /** Papers available when it is reached. */
  papers: PaperId[];
}

/** Adds steps whose needs are met until nothing changes. Null when the ID stays out of reach. */
function reach(
  chosen: StepRule[],
  goal: StepRule,
  held: PaperId[],
  uses: PaperUse[],
  today: string,
  lastDay: string | undefined
): Reached[] | null {
  const papers = [...held];
  const reached: Reached[] = [];
  let waiting = [...chosen];
  let elapsed = 0;

  const tryStep = (step: StepRule): boolean => {
    const day = addDays(today, elapsed);
    const usable = uses.filter(use => usableOn(use, day, lastDay));
    if (!meets(step.requires, papers, usable)) return false;
    reached.push({ step, day, papers: [...papers] });
    return true;
  };

  let changed = true;
  while (changed) {
    changed = false;
    for (const step of waiting) {
      if (!tryStep(step)) continue;
      papers.push(...step.yields);
      elapsed += step.planDays;
      waiting = waiting.filter(other => other !== step);
      changed = true;
    }
  }
  return waiting.length === 0 && tryStep(goal) ? reached : null;
}

/** Every set of steps that reaches the ID and would not if any one were removed. */
function minimalReaching(
  optional: StepRule[],
  attempt: (chosen: StepRule[]) => Reached[] | null
): Reached[][] {
  const found: Array<{ mask: number; reached: Reached[] }> = [];
  const masks = Array.from({ length: 1 << optional.length }, (_, mask) => mask).sort(
    (a, b) => bitCount(a) - bitCount(b)
  );
  for (const mask of masks) {
    if (found.some(plan => (plan.mask & mask) === plan.mask)) continue;
    const reached = attempt(optional.filter((_, index) => mask & (1 << index)));
    if (reached) found.push({ mask, reached });
  }
  return found.map(plan => plan.reached);
}

function bitCount(value: number): number {
  let count = 0;
  for (let rest = value; rest; rest &= rest - 1) count += 1;
  return count;
}

function describePlan(
  reached: Reached[],
  goal: StepRule,
  held: PaperId[],
  uses: PaperUse[],
  today: string,
  lastDay: string | undefined,
  releaseKnown: boolean
): GuideRoutePlan {
  const steps = reached.map(({ step, day, papers }): PlannedStep => {
    const usable = uses.filter(use => usableOn(use, day, lastDay));
    // The form has a last day, and offices differ on it. Leave it out where the
    // other papers are enough.
    const lasting = papers.filter(paper => paper !== 'prison-form');
    const bring = smallestSet(
      step.requires,
      step === goal && meets(step.requires, lasting, usable) ? lasting : papers,
      usable
    );
    const relied = usable.filter(
      use => bring.includes(use.paper) && asksFor(step.requires, use.purpose)
    );
    const flags: StepFlag[] = [];
    if (bring.includes('prison-form') && step !== goal) {
      if (lastDay === undefined) flags.push('form-date-unknown');
      else if (today > lastDay) flags.push('form-over-120-days');
    }
    const have =
      step.key === 'gather-address'
        ? PAPER_IDS.filter(
            paper =>
              held.includes(paper) &&
              usable.some(use => use.paper === paper && use.purpose.startsWith('residency-'))
          )
        : [];
    const provesAddress = have.includes('prison-form') || (bring.includes('prison-form') && step === goal);
    if (provesAddress && !releaseKnown) {
      flags.push('release-date-unknown');
    }
    if ([step, ...relied].some(rule => isOverdue(rule, today))) flags.push('rule-overdue');
    return {
      key: step.key,
      rule: step,
      dependsOn: reached
        .filter(other => other.step.yields.some(paper => bring.includes(paper) && !held.includes(paper)))
        .map(other => other.step.key),
      bring,
      have,
      flags,
    };
  });
  const reliesOnForm = steps.some(step => step.rule === goal && step.bring.includes('prison-form'));
  const countsForm = steps.some(step => step.have.includes('prison-form'));
  return {
    kind: 'route',
    steps,
    ...(reliesOnForm ? { formLastDay: lastDay } : {}),
    ...(countsForm ? { formProofDay: lastDay } : {}),
  };
}

function asksFor(requires: AnyOf[], purpose: Purpose): boolean {
  return requires.some(anyOf => anyOf.some(needs => needs.some(need => need.purpose === purpose)));
}

/** The fewest papers that meet every need. Ties go to the earlier paper in PAPER_IDS. */
function smallestSet(requires: AnyOf[], papers: PaperId[], uses: PaperUse[]): PaperId[] {
  // Papers that prove the same things are interchangeable, so only as many of
  // each kind as one purpose can ask for need trying.
  const kinds = new Map<string, number>();
  const candidates = PAPER_IDS.filter(paper => {
    if (!papers.includes(paper)) return false;
    const proves = uses
      .filter(use => use.paper === paper && asksFor(requires, use.purpose))
      .map(use => `${use.purpose}:${use.fills}:${use.kind ?? ''}`)
      .sort()
      .join();
    if (!proves) return false;
    const seen = kinds.get(proves) ?? 0;
    kinds.set(proves, seen + 1);
    return seen < 2;
  });

  for (let size = 0; size <= candidates.length; size += 1) {
    const found = firstCombination(candidates, size, set => meets(requires, set, uses));
    if (found) return found;
  }
  throw new Error('A reached step has no set of papers that meets its needs.');
}

function firstCombination(
  items: PaperId[],
  size: number,
  accept: (set: PaperId[]) => boolean,
  start = 0,
  picked: PaperId[] = []
): PaperId[] | null {
  if (picked.length === size) return accept(picked) ? picked : null;
  for (let index = start; index < items.length; index += 1) {
    const found = firstCombination(items, size, accept, index + 1, [...picked, items[index]]);
    if (found) return found;
  }
  return null;
}

/** Fits the form's last day, then fewest errands, least gathering, shortest wait, lowest cost, id. */
function comparePlans(a: GuideRoutePlan, b: GuideRoutePlan): number {
  const count = (plan: GuideRoutePlan, gather: boolean) =>
    plan.steps.filter(step => (step.rule.kind === 'gather') === gather).length;
  const total = (plan: GuideRoutePlan, field: 'planDays' | 'costCents') =>
    plan.steps.reduce((sum, step) => sum + step.rule[field], 0);
  const id = (plan: GuideRoutePlan) => plan.steps.map(step => step.rule.id).join();
  return (
    Number(b.formLastDay !== undefined) - Number(a.formLastDay !== undefined) ||
    count(a, false) - count(b, false) ||
    count(a, true) - count(b, true) ||
    total(a, 'planDays') - total(b, 'planDays') ||
    total(a, 'costCents') - total(b, 'costCents') ||
    (id(a) < id(b) ? -1 : 1)
  );
}
