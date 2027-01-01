import { describe, expect, it } from 'vitest';
import {
  FactStatus,
  GraphVersion,
  RouteEngine,
  RoutingSnapshot,
  VIRGINIA_ID,
  endOfDayInVirginia,
  instantInVirginia,
  planGuide,
  planToFacts,
  routeForPlan,
  type GuideAnswers,
  type StepCopy,
} from '../src';

const copy: StepCopy = step => ({
  title: `Do ${step.key}`,
  why: `Because of ${step.key}`,
  bring: step.bring,
  cost: step.rule.costLabel,
  notes: [],
});

function factsFor(answers: GuideAnswers) {
  const plan = planGuide(VIRGINIA_ID, answers, '2026-12-31');
  if (plan.kind !== 'route') throw new Error('Expected a route.');
  return planToFacts(plan, copy, {
    rulebookVersion: VIRGINIA_ID.version,
    planHash: 'hash',
    now: new Date('2026-12-31T12:00:00Z'),
    newId: ref => `id-${ref}`,
  });
}

const caseOne: GuideAnswers = {
  papers: ['prison-form', 'shelter-agreement', 'ssn-known'],
  born: 'virginia',
  formIssuedOn: '2026-12-03',
  releasedOn: '2026-12-03',
};

describe('plan to Route', () => {
  it('orders case 1 and says what each step unlocks and when it is due', () => {
    const route = routeForPlan(factsFor(caseOne));
    expect(route.steps.map(step => step.guide?.stepKey)).toEqual([
      'birth-certificate-dmv',
      'state-id',
    ]);
    expect(route.steps[0]).toMatchObject({ status: 'FOCUS', unlocks: ['Do state-id'] });
    expect(route.steps[1].deadline).toBe('2027-04-03T03:59:00.000Z');
  });

  it('puts the birth certificate before gathering papers', () => {
    const route = routeForPlan(factsFor({ papers: ['probation-form'], born: 'virginia' }));
    expect(route.steps.map(step => step.guide?.stepKey)).toEqual([
      'birth-certificate-dmv',
      'gather-address',
      'gather-ssn',
      'state-id',
    ]);
  });

  it('carries the source and marks every Fact as a verified rule', () => {
    const facts = factsFor(caseOne);
    expect(facts.map(fact => fact.payload.key).sort()).toEqual([
      'ACTION',
      'ACTION',
      'DEADLINE',
      'DEPENDENCY',
    ]);
    for (const fact of facts) {
      expect(fact.provenance?.source).toBe('verified_rule');
      expect(fact.payload.guide).toMatchObject({ guide: 'va-id', planHash: 'hash' });
      expect(fact.payload.guide.ruleId).toMatch(/^va-id\.step\./);
    }
    expect(facts[0].payload.guide).toMatchObject({
      rulebookVersion: 'va-id/2027.2',
      cost: '$17, charged even if they find no record',
      source: { checkedOn: '2026-12-31' },
    });
  });

  it('ends the day at 11:59 PM in Virginia, in winter and summer time', () => {
    expect(endOfDayInVirginia('2027-01-15')).toBe('2027-01-16T04:59:00.000Z');
    expect(endOfDayInVirginia('2027-04-02')).toBe('2027-04-03T03:59:00.000Z');
  });

  it('turns a morning in Virginia into an instant, on the day clocks change too', () => {
    expect(instantInVirginia('2027-01-15', '10:00')).toBe('2027-01-15T15:00:00.000Z');
    expect(instantInVirginia('2027-03-14', '10:00')).toBe('2027-03-14T14:00:00.000Z');
    expect(instantInVirginia('2027-11-07', '10:00')).toBe('2027-11-07T15:00:00.000Z');
  });

  it('adds nothing to a Route without a guide', () => {
    const now = new Date('2026-01-01T00:00:00Z');
    const graph = new GraphVersion('g', [
      {
        id: 'a',
        status: FactStatus.Confirmed,
        payload: { key: 'ACTION', value: { title: 'A', description: '', status: 'OPEN' } },
        provenance: { source: 'user_input' },
        createdAt: now,
        updatedAt: now,
      },
    ]);
    const route = RouteEngine.generateRoute(new RoutingSnapshot('s', graph, []));
    expect('guide' in graph.nodes[0]).toBe(false);
    expect('guide' in route.steps[0]).toBe(false);
  });
});
