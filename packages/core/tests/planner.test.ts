import { describe, expect, it } from 'vitest';
import {
  CycleDetector,
  VIRGINIA_ID,
  formLastDay,
  planGuide,
  type GuideAnswers,
  type GuidePlan,
  type PaperId,
  type StepKey,
} from '../src';

const TODAY = '2026-12-31';

function route(plan: GuidePlan) {
  if (plan.kind !== 'route') throw new Error(`Expected a route, got ${plan.kind}.`);
  return plan;
}

const validForm = { formIssuedOn: '2026-12-03', releasedOn: '2026-12-03' };
const cases: Array<{
  name: string;
  answers: GuideAnswers;
  before: Partial<Record<StepKey, StepKey[]>>;
  lastDay?: string;
}> = [
  {
    name: '1: valid prison form',
    answers: { papers: ['prison-form', 'ssn-known'], born: 'virginia', ...validForm },
    before: { 'birth-certificate-dmv': [], 'gather-address': [] },
  },
  {
    name: '1b: valid prison form and one address paper',
    answers: {
      papers: ['prison-form', 'shelter-agreement', 'ssn-known'],
      born: 'virginia',
      ...validForm,
    },
    before: { 'birth-certificate-dmv': [] },
    lastDay: '2027-04-02',
  },
  {
    name: '2: prison form past its last day',
    answers: {
      papers: ['prison-form', 'ssn-known'],
      born: 'virginia',
      formIssuedOn: '2026-06-01',
      releasedOn: '2026-06-01',
    },
    before: { 'birth-certificate-dmv': [], 'gather-address': [] },
  },
  {
    name: '3: birth certificate and valid prison form',
    answers: {
      papers: ['birth-certificate', 'prison-form', 'ssn-known'],
      born: 'other-state',
      ...validForm,
    },
    before: { 'gather-address': [] },
  },
  {
    name: '4: two secondary papers',
    answers: { papers: ['medicaid-card', 'utility-bill-2mo', 'ssn-known'], born: 'virginia' },
    before: { 'birth-certificate-dmv': [], 'gather-address': [] },
  },
  {
    name: '5: a relative with ID',
    answers: { papers: ['relative-with-id', 'ssn-known'], born: 'virginia' },
    before: { 'birth-certificate-relative': [], 'gather-address': [] },
  },
  {
    name: '7: born in another state',
    answers: { papers: ['ssn-known'], born: 'other-state' },
    before: { 'birth-certificate-other-state': [], 'gather-address': [] },
  },
  {
    name: '9: unexpired passport',
    answers: { papers: ['us-passport', 'ssn-known'], born: 'virginia' },
    before: { 'gather-address': [] },
  },
  {
    name: '10: does not know the Social Security number',
    answers: { papers: ['prison-form'], born: 'virginia', ...validForm },
    before: { 'birth-certificate-dmv': [], 'gather-address': [], 'gather-ssn': [] },
  },
  {
    name: '11: probation form only',
    answers: { papers: ['probation-form', 'ssn-known'], born: 'virginia' },
    before: { 'birth-certificate-dmv': [], 'gather-address': [] },
  },
  {
    name: '12: form ends before the birth certificate could arrive',
    answers: {
      papers: ['prison-form', 'ssn-known'],
      born: 'virginia',
      formIssuedOn: '2026-09-05',
    },
    before: { 'birth-certificate-dmv': [], 'gather-address': [] },
  },
];

const caseNamed = (name: string) => cases.find(item => item.name.startsWith(`${name}:`))!;

describe('expected Virginia ID routes', () => {
  it.each(cases)('case $name', ({ answers, before, lastDay }) => {
    const plan = route(planGuide(VIRGINIA_ID, answers, TODAY));
    const beforeKeys = Object.keys(before).sort();
    const waits = Object.fromEntries(
      plan.steps.map(step => [step.key, [...step.dependsOn].sort()])
    );
    expect(waits).toEqual({ ...before, 'state-id': beforeKeys });
    expect(plan.formLastDay).toBe(lastDay);
  });

  it('case 6: says there is no confirmed way, and what would open one', () => {
    expect(planGuide(VIRGINIA_ID, { papers: ['ssn-known'], born: 'virginia' }, TODAY)).toEqual({
      kind: 'no-confirmed-way',
      missing: ['birth-primary', 'birth-secondary'],
    });
  });

  it('case 8: does not cover a person born outside the U.S.', () => {
    expect(
      planGuide(VIRGINIA_ID, { papers: ['us-passport'], born: 'outside-us' }, TODAY)
    ).toEqual({ kind: 'not-covered' });
  });
});

describe('the prison form', () => {
  it('ends 120 days after issue or release, whichever comes first', () => {
    expect(formLastDay('2026-12-03', '2026-12-10')).toBe('2027-04-02');
    expect(formLastDay('2026-12-10', '2026-12-03')).toBe('2027-04-02');
    expect(formLastDay('2026-12-03')).toBe('2027-04-02');
    expect(formLastDay(undefined, '2026-12-03')).toBeUndefined();
  });

  it('is one proof of address, not two', () => {
    const answers = { papers: ['birth-certificate', 'prison-form', 'ssn-known'] as PaperId[], ...validForm };
    const plan = route(planGuide(VIRGINIA_ID, { ...answers, born: 'virginia' }, TODAY));
    expect(plan.steps.find(step => step.key === 'gather-address')!.have).toEqual(['prison-form']);
  });

  it('counts on its last day and not the day after', () => {
    const answers: GuideAnswers = {
      papers: ['birth-certificate', 'prison-form', 'postmarked-mail', 'ssn-known'],
      born: 'virginia',
      ...validForm,
    };
    expect(route(planGuide(VIRGINIA_ID, answers, '2027-04-02')).steps.map(s => s.key)).toEqual([
      'state-id',
    ]);
    expect(
      route(planGuide(VIRGINIA_ID, answers, '2027-04-03')).steps.map(s => s.key).sort()
    ).toEqual(['gather-address', 'state-id']);
  });

  it('with an unknown date still orders a birth certificate, and is not used for the ID', () => {
    const plan = route(
      planGuide(VIRGINIA_ID, { papers: ['prison-form', 'ssn-known'], born: 'virginia' }, TODAY)
    );
    expect(plan.steps.map(step => step.key).sort()).toEqual([
      'birth-certificate-dmv',
      'gather-address',
      'state-id',
    ]);
    expect(plan.formLastDay).toBeUndefined();
    expect(plan.steps.find(step => step.key === 'state-id')!.bring).not.toContain('prison-form');
    expect(plan.steps.find(step => step.key === 'birth-certificate-dmv')!.flags).toContain(
      'form-date-unknown'
    );
  });

  it('warns that its last day may be earlier when the release date is unknown', () => {
    const flags = (dates: Partial<GuideAnswers>) =>
      route(
        planGuide(
          VIRGINIA_ID,
          {
            papers: ['birth-certificate', 'prison-form', 'shelter-agreement', 'ssn-known'],
            born: 'virginia',
            ...dates,
          },
          TODAY
        )
      ).steps.find(step => step.key === 'state-id')!.flags;
    expect(flags({ formIssuedOn: '2026-12-03' })).toEqual(['release-date-unknown']);
    expect(flags(validForm)).toEqual([]);
    // Without an issue date the form is not used, so there is no last day to doubt.
    expect(flags({})).toEqual([]);
  });

  it('is flagged only once it is over 120 days old', () => {
    const flags = (name: string) =>
      route(planGuide(VIRGINIA_ID, caseNamed(name).answers, TODAY)).steps.find(
        step => step.key === 'birth-certificate-dmv'
      )!.flags;
    expect(flags('2')).toEqual(['form-over-120-days']);
    expect(flags('1')).toEqual([]);
  });
});

describe('planning rules', () => {
  it('never uses a rule before it starts or after it ends', () => {
    const book = {
      ...VIRGINIA_ID,
      uses: VIRGINIA_ID.uses.map(use =>
        use.paper === 'probation-form' ? { ...use, effectiveTo: '2026-12-31' } : use
      ),
    };
    const answers: GuideAnswers = { papers: ['probation-form', 'ssn-known'], born: 'virginia' };
    expect(planGuide(book, answers, '2026-12-31').kind).toBe('route');
    expect(planGuide(book, answers, '2027-01-01').kind).toBe('no-confirmed-way');
    expect(planGuide(VIRGINIA_ID, answers, '2026-01-01').kind).toBe('no-confirmed-way');
  });

  it('marks a step whose rule is due for review', () => {
    const plan = route(planGuide(VIRGINIA_ID, caseNamed('11').answers, '2027-06-01'));
    for (const step of plan.steps) expect(step.flags).toContain('rule-overdue');
  });

  it('counts the address proofs a person already has', () => {
    const plan = route(planGuide(VIRGINIA_ID, caseNamed('4').answers, TODAY));
    expect(plan.steps.find(step => step.key === 'gather-address')!.have).toEqual([
      'utility-bill-2mo',
    ]);
  });

  it('drops a refused paper', () => {
    expect(
      planGuide(VIRGINIA_ID, { papers: ['ssn-known'], born: 'virginia', ...validForm }, TODAY).kind
    ).toBe('no-confirmed-way');
  });

  it('does not depend on the order papers are given in', () => {
    const papers: PaperId[] = ['lease', 'medicaid-card', 'us-passport', 'dd214', 'postmarked-mail'];
    const answers: GuideAnswers = { papers, born: 'virginia' };
    expect(planGuide(VIRGINIA_ID, { ...answers, papers: [...papers].reverse() }, TODAY)).toEqual(
      planGuide(VIRGINIA_ID, answers, TODAY)
    );
  });

  it('never loops, and never sends a person without what the office lists', () => {
    const evidence: PaperId[] = [
      'prison-form', 'probation-form', 'birth-certificate', 'us-passport', 'work-school-id',
      'state-id-1yr', 'state-id-5yr', 'medicaid-card', 'utility-bill-6mo', 'school-records',
      'dd214', 'selective-service', 'relative-with-id', 'ssn-known',
    ];
    const addresses: PaperId[][] = [[], ['utility-bill-2mo'], ['lease', 'postmarked-mail']];
    const failures: string[] = [];
    let routes = 0;
    let deadEnds = 0;

    for (let mask = 0; mask < 1 << evidence.length; mask += 1) {
      const held = evidence.filter((_, index) => mask & (1 << index));
      const dates = held.includes('prison-form')
        ? [validForm, { formIssuedOn: '2026-06-01' }, {}]
        : [{}];
      for (const born of ['virginia', 'other-state'] as const) {
        // One address level per combination keeps the sweep quick and still varied.
        const address = addresses[mask % addresses.length];
        for (const date of dates) {
          const papers = [...held, ...address];
          const plan = planGuide(VIRGINIA_ID, { papers, born, ...date }, TODAY);
          if (plan.kind !== 'route') {
            deadEnds += 1;
            continue;
          }
          routes += 1;
          const edges = plan.steps.flatMap(step =>
            step.dependsOn.map(sourceId => ({ sourceId, targetId: step.key, type: 'BLOCKS' as const }))
          );
          if (CycleDetector.hasCycle(edges)) failures.push(`loop: ${papers}`);
          for (const step of plan.steps) {
            const given = new Set<PaperId>([
              ...papers,
              ...plan.steps
                .filter(other => step.dependsOn.includes(other.key))
                .flatMap(other => other.rule.yields),
            ]);
            if (step.bring.some(paper => !given.has(paper))) {
              failures.push(`${step.key} brings a paper nobody has: ${papers}`);
            }
            const counts = new Map<string, number>();
            for (const use of VIRGINIA_ID.uses) {
              if (!step.bring.includes(use.paper)) continue;
              if (use.validDays && !('releasedOn' in date)) continue;
              counts.set(use.purpose, (counts.get(use.purpose) ?? 0) + use.fills);
            }
            const met = step.rule.requires.every(anyOf =>
              anyOf.some(all => all.every(need => (counts.get(need.purpose) ?? 0) >= need.count))
            );
            if (!met) failures.push(`${step.key} is short of a paper: ${papers}`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
    expect(routes).toBeGreaterThan(20_000);
    expect(deadEnds).toBeGreaterThan(0);
  }, 30_000);
});

describe('papers that are safer to rely on', () => {
  it('does not lean on the prison form, or its last day, when other papers are enough', () => {
    const plan = route(
      planGuide(
        VIRGINIA_ID,
        {
          papers: ['prison-form', 'birth-certificate', 'lease', 'pay-stub', 'ssn-known'],
          born: 'virginia',
          ...validForm,
        },
        TODAY
      )
    );
    expect(plan.formLastDay).toBeUndefined();
    expect(plan.steps[0].bring).toEqual(['birth-certificate', 'lease', 'pay-stub', 'ssn-known']);
    // A sweep of tens of thousands of routes: seconds on a busy machine, not a hang.
  }, 30_000);

  it('counts utility bills once toward a birth certificate, however many there are', () => {
    const bills: PaperId[] = ['utility-bill-2mo', 'utility-bill-6mo', 'ssn-known'];
    expect(planGuide(VIRGINIA_ID, { papers: bills, born: 'virginia' }, TODAY).kind).toBe(
      'no-confirmed-way'
    );
    const more = route(
      planGuide(VIRGINIA_ID, { papers: [...bills, 'school-records'], born: 'virginia' }, TODAY)
    );
    expect(more.steps.find(step => step.key === 'birth-certificate-dmv')?.bring).toHaveLength(2);
  });
});
