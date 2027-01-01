import { describe, expect, it } from 'vitest';
import {
  FOOD_PAPERS,
  RULEBOOKS,
  VIRGINIA_FOOD,
  launchReady,
  planFood,
  reviewReport,
  routeForPlan,
  stepsToFacts,
  type FoodAnswers,
  type FoodStepKey,
} from '../src';

const TODAY = '2026-12-31';
const caseOne = {
  citizen: 'yes',
  staying: 'housed',
  money: 'under-150',
  identity: ['prison-form'],
  ssnKnown: true,
} satisfies FoodAnswers;

/** The whole order a person sees, after the Route Engine has run. */
function order(answers: FoodAnswers): FoodStepKey[] | null {
  const plan = planFood(VIRGINIA_FOOD, answers, TODAY);
  if (plan.kind !== 'route') return null;
  const facts = stepsToFacts(
    'va-food',
    plan.steps.map(step => ({
      key: step.key,
      ruleId: step.rule.id,
      source: step.rule.source,
      text: { title: step.key, why: '', bring: [], notes: [] },
      dependsOn: step.dependsOn,
      officeFirst: step.officeFirst,
    })),
    {
      rulebookVersion: VIRGINIA_FOOD.version,
      planHash: 'hash',
      now: new Date('2026-12-31T12:00:00Z'),
      newId: ref => ref,
    }
  );
  const route = routeForPlan(facts);
  expect(route.steps[0].status).toBe('FOCUS');
  expect(route.steps).toHaveLength(plan.steps.length);
  return route.steps.map(step => step.title as FoodStepKey);
}

describe('the expected food routes, in full order', () => {
  const full: FoodStepKey[] = [
    'apply-snap',
    'ask-medicaid',
    'interview',
    'send-papers',
    'three-months',
  ];
  const rows: [string, FoodAnswers, FoodStepKey[] | null][] = [
    ['1: little money, prison form', caseOne, full],
    [
      '2: no papers',
      { ...caseOne, identity: [] },
      ['apply-snap', 'ask-medicaid', 'find-person', 'interview', 'send-papers', 'three-months'],
    ],
    ['3: no fixed place', { ...caseOne, staying: 'no-address' }, full],
    ['4: neither money answer', { ...caseOne, money: 'neither' }, full],
    ['5: not sure about money', { ...caseOne, money: 'unsure' }, full],
    [
      '6: treatment program',
      { ...caseOne, staying: 'program', treatment: 'yes' },
      ['apply-with-staff', 'ask-medicaid', 'interview', 'send-papers', 'three-months'],
    ],
    [
      '7: program that gives most meals',
      { citizen: 'yes', staying: 'program', treatment: 'no' },
      ['ask-program', 'ask-medicaid'],
    ],
    ['8: still inside', { citizen: 'yes', staying: 'inside' }, ['medicaid-inside']],
    ['9: not a citizen, or not sure', { citizen: 'no' }, null],
  ];
  it.each(rows)('case %s', (_name, answers, expected) => {
    expect(order(answers)).toEqual(expected);
  });

  it('case 10: asks Social Security after applying and before the papers', () => {
    const steps = order({ ...caseOne, ssnKnown: false })!;
    expect(steps.slice(0, 2)).toEqual(['apply-snap', 'ask-medicaid']);
    expect(steps.indexOf('ask-ssn')).toBeLessThan(steps.indexOf('send-papers'));
    expect(steps).toHaveLength(6);
  });
});

describe('every combination of answers', () => {
  const all: FoodAnswers[] = [
    { citizen: 'no' },
    { citizen: 'yes', staying: 'inside' },
    { citizen: 'yes', staying: 'program', treatment: 'no' },
  ];
  for (const place of [
    { staying: 'housed' },
    { staying: 'no-address' },
    { staying: 'program', treatment: 'yes' },
  ] as const)
      for (const money of ['under-150', 'rent-over', 'neither', 'unsure'] as const)
        for (const identity of [[], ...FOOD_PAPERS.map(paper => [paper]), [...FOOD_PAPERS]])
          for (const ssnKnown of [true, false])
            all.push({
              citizen: 'yes',
              ...place,
              money,
              identity,
              ssnKnown,
            });

  it('starts where the design says, and always applies before anything that waits', () => {
    expect(all.length).toBe(3 + 3 * 4 * 9 * 2);
    for (const answers of all) {
      const steps = order(answers);
      if (answers.citizen === 'no') {
        expect(steps).toBeNull();
        continue;
      }
      const first =
        answers.staying === 'inside'
          ? 'medicaid-inside'
          : answers.staying === 'program'
            ? answers.treatment === 'yes'
              ? 'apply-with-staff'
              : 'ask-program'
            : 'apply-snap';
      expect(steps![0]).toBe(first);
      if (first === 'medicaid-inside') expect(steps).toEqual([first]);
      else expect(steps![1]).toBe('ask-medicaid');
    }
  });
});

describe('the Virginia food rulebook', () => {
  const rules = [...VIRGINIA_FOOD.uses, ...VIRGINIA_FOOD.steps];

  it('gives every rule a source we allow, an owner, and a check date', () => {
    for (const rule of rules) {
      expect(rule.source.url, rule.id).toMatch(
        /^https:\/\/(([a-z]+\.)*virginia\.gov|www\.virginialawhelp\.org|www\.law\.cornell\.edu|211virginia\.org|vafoodbanks\.org)\//
      );
      expect(rule.source.checkedOn, rule.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(rule.owner, rule.id).not.toBe('');
    }
    expect(new Set(rules.map(rule => rule.id)).size).toBe(rules.length);
  });

  it('names only rules that exist when a step rests on others', () => {
    const ids = new Set(VIRGINIA_FOOD.uses.map(rule => rule.id));
    for (const step of VIRGINIA_FOOD.steps) {
      for (const id of step.restsOn) expect(ids.has(id), `${step.id} rests on ${id}`).toBe(true);
    }
  });

  // Registering with a felony conviction can be a crime.
  it('never offers a voter card as identity', () => {
    expect(FOOD_PAPERS.join()).not.toMatch(/vot/i);
    expect(JSON.stringify(VIRGINIA_FOOD)).not.toMatch(/voter/i);
  });

  it('is reviewed every week, and both open questions are settled by the guide', () => {
    expect(RULEBOOKS).toContain(VIRGINIA_FOOD);
    expect(reviewReport(VIRGINIA_FOOD, TODAY)).toMatchObject({ exitCode: 0, checked: rules.length });
    expect(launchReady(VIRGINIA_FOOD)).toBe(true);
    expect(VIRGINIA_FOOD.confirmations.map(item => item.settledBy)).toEqual(['guide', 'guide']);
  });

  it('flags a step when a rule it rests on is overdue', () => {
    const old = (day: string) => ({
      ...VIRGINIA_FOOD,
      uses: VIRGINIA_FOOD.uses.map(rule =>
        rule.id === 'va-food.rule.seven-days'
          ? { ...rule, source: { ...rule.source, checkedOn: day } }
          : rule
      ),
    });
    const plan = planFood(old('2026-01-01'), caseOne, TODAY);
    if (plan.kind !== 'route') throw new Error('Expected a route.');
    expect(plan.steps.find(step => step.key === 'apply-snap')?.overdue).toBe('2026-01-01');
    expect(plan.steps.find(step => step.key === 'ask-medicaid')?.overdue).toBeUndefined();
  });
});
