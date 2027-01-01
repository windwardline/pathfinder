import { describe, expect, it } from 'vitest';
import { VIRGINIA_ID, launchReady, overdueRules, reviewReport, type RuleMeta, type Rulebook } from '../src';

const rules = [...VIRGINIA_ID.uses, ...VIRGINIA_ID.steps];

function checkedOn(day: string): Rulebook {
  const recheck = <T extends RuleMeta>(rule: T): T => ({
    ...rule,
    source: { ...rule.source, checkedOn: day },
    also: rule.also?.map(source => ({ ...source, checkedOn: day })),
  });
  return {
    ...VIRGINIA_ID,
    uses: VIRGINIA_ID.uses.map(recheck),
    steps: VIRGINIA_ID.steps.map(recheck),
  };
}

function answered(count: number): Rulebook {
  return {
    ...VIRGINIA_ID,
    confirmations: VIRGINIA_ID.confirmations.map((item, index) =>
      index < count
        ? item
        : { ...item, answer: null }
    ),
  };
}

describe('Virginia ID rulebook', () => {
  it('gives every rule an official source, an owner, and a check date', () => {
    expect(rules.length).toBeGreaterThan(20);
    for (const rule of rules) {
      expect(rule.source.url, rule.id).toMatch(/^https:\/\/([a-z]+\.)*(virginia|cdc)\.gov\//);
      expect(rule.source.checkedOn, rule.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(rule.owner, rule.id).not.toBe('');
    }
  });

  it('has unique rule ids', () => {
    expect(new Set(rules.map(rule => rule.id)).size).toBe(rules.length);
  });

  it('does not count the prison form as legal presence', () => {
    expect(
      VIRGINIA_ID.uses.some(use => use.paper === 'prison-form' && use.purpose === 'legal-presence')
    ).toBe(false);
  });

  it('never mentions registering to vote', () => {
    expect(JSON.stringify(VIRGINIA_ID)).not.toMatch(/voter|vote/i);
  });

  it('flags a rule on the 91st day after its check, not the 90th', () => {
    const book = checkedOn('2027-01-01');
    expect(overdueRules(book, '2027-04-01')).toHaveLength(0);
    expect(overdueRules(book, '2027-04-02')).toHaveLength(rules.length);
  });

  it('comes due when a second source does, and the last resort for a number has one', () => {
    const step = VIRGINIA_ID.steps.find(item => item.key === 'gather-ssn')!;
    expect(step.also?.map(source => source.label)).toEqual(['Virginia SNAP Manual, Part VII.G']);
    const stale = { ...step, also: [{ ...step.also![0], checkedOn: '2026-01-01' }] };
    expect(overdueRules({ ...VIRGINIA_ID, uses: [], steps: [stale] }, '2027-01-02')).toHaveLength(1);
  });

  it('is ready to launch only when all six answers have a source and a date', () => {
    expect(VIRGINIA_ID.confirmations).toHaveLength(6);
    expect(launchReady(answered(6))).toBe(true);
    expect(launchReady(answered(5))).toBe(false);
    expect(launchReady({ ...VIRGINIA_ID, confirmations: [] })).toBe(false);
    const without = (change: Partial<Rulebook['confirmations'][number]>) => {
      const book = answered(6);
      book.confirmations[2] = { ...book.confirmations[2], ...change };
      return launchReady(book);
    };
    expect(without({ sources: [] })).toBe(false);
    expect(without({ answeredOn: null })).toBe(false);
  });

  it('answers every question from an official source, and says which ones no source settles', () => {
    expect(launchReady(VIRGINIA_ID)).toBe(true);
    for (const item of VIRGINIA_ID.confirmations) {
      for (const source of item.sources) {
        expect(source.url, String(item.id)).toMatch(/^https:\/\/([a-z]+\.)*virginia\.gov\//);
      }
    }
    const open = VIRGINIA_ID.confirmations.filter(item => item.settledBy === 'guide');
    expect(open.map(item => item.id)).toEqual([3, 4, 6]);
  });

  it('cites the form DMV links to, not a draft', () => {
    expect(JSON.stringify(rules)).not.toMatch(/draft/i);
  });
});

describe('rule review report', () => {
  it('passes when every rule is current and names how many it read', () => {
    const report = reviewReport(checkedOn('2027-01-01'), '2027-02-01');
    expect(report).toMatchObject({ exitCode: 0, checked: rules.length, overdue: [] });
  });

  it('fails and names each overdue rule', () => {
    const report = reviewReport(checkedOn('2027-01-01'), '2027-06-01');
    expect(report.exitCode).toBe(1);
    expect(report.overdue).toHaveLength(rules.length);
  });

  it('fails when it examined nothing', () => {
    expect(reviewReport({ ...VIRGINIA_ID, uses: [], steps: [] }, '2027-01-01').exitCode).toBe(1);
  });
});
