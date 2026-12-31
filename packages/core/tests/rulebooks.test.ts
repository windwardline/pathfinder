import { describe, expect, it } from 'vitest';
import {
  FactStatus,
  RULEBOOKS,
  VIRGINIA_ID,
  launchReady,
  reviewAll,
  routeForPlan,
  stepsToFacts,
  type RuleSet,
  type StepDraft,
} from '../src';

const source = VIRGINIA_ID.steps[0].source;
const settled = VIRGINIA_ID.confirmations[0];
const book = (change: Partial<RuleSet> = {}): RuleSet => ({
  version: 'test/1',
  uses: [],
  steps: [VIRGINIA_ID.steps[0]],
  mustSettle: [1, 2],
  confirmations: [settled, { ...settled, id: 2, settledBy: 'guide' }],
  ...change,
});

describe('launching any guide', () => {
  it('accepts a question that no source settles once the guide has an answer for it', () => {
    expect(launchReady(book())).toBe(true);
  });

  it('refuses an empty answer, a missing question, and a book that names no questions', () => {
    const [first, second] = book().confirmations;
    expect(launchReady(book({ confirmations: [first, { ...second, answer: ' ' }] }))).toBe(false);
    expect(launchReady(book({ confirmations: [first] }))).toBe(false);
    expect(launchReady(book({ mustSettle: [], confirmations: [] }))).toBe(false);
  });
});

describe('the weekly review of every rulebook', () => {
  it('reads the Virginia ID rules', () => {
    expect(RULEBOOKS).toContain(VIRGINIA_ID);
  });

  it('passes when every book is current', () => {
    const { reports, exitCode } = reviewAll([VIRGINIA_ID, book()], '2027-01-15');
    expect(exitCode).toBe(0);
    expect(reports.map(report => report.version)).toEqual([VIRGINIA_ID.version, 'test/1']);
  });

  it('fails when any one book is empty or overdue, or when there are none', () => {
    expect(reviewAll([VIRGINIA_ID, book({ steps: [] })], '2027-01-15').exitCode).toBe(1);
    expect(reviewAll([VIRGINIA_ID, book()], '2027-06-01').exitCode).toBe(1);
    expect(reviewAll([], '2027-01-15').exitCode).toBe(1);
  });
});

describe('writing any guide as Facts', () => {
  const draft = (key: string, dependsOn: string[] = [], officeFirst = false): StepDraft => ({
    key,
    ruleId: `rule.${key}`,
    source,
    text: { title: key, why: 'why', bring: [], notes: [], notice: `notice ${key}` },
    dependsOn,
    officeFirst,
  });
  const options = {
    rulebookVersion: 'test/1',
    planHash: 'hash',
    now: new Date('2026-12-31T12:00:00Z'),
    newId: (ref: string) => `id-${ref}`,
  };

  it('names the guide, keeps the notice, and lets the engine order the steps', () => {
    const facts = stepsToFacts(
      'va-food',
      [draft('b'), draft('c', ['a']), draft('a', [], true)],
      options
    );
    expect(facts.every(fact => fact.status === FactStatus.Confirmed)).toBe(true);
    const route = routeForPlan(facts);
    expect(route.steps.map(step => step.title)).toEqual(['a', 'b', 'c']);
    expect(route.steps[0].guide).toMatchObject({ guide: 'va-food', notice: 'notice a' });
    expect(facts.some(fact => fact.payload.key === 'DEADLINE')).toBe(false);
  });

  it('writes the deadline a guide gives it', () => {
    const facts = stepsToFacts('va-id', [draft('a')], {
      ...options,
      deadline: { stepKey: 'a', title: 'Last day', dueAt: '2027-04-03T03:59:00.000Z' },
    });
    expect(routeForPlan(facts).steps[0].deadline).toBe('2027-04-03T03:59:00.000Z');
  });
});
