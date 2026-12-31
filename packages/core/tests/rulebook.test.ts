import { describe, expect, it } from 'vitest';
import { VIRGINIA_ID, launchReady, overdueRules, reviewReport, type Rulebook } from '../src';

const rules = [...VIRGINIA_ID.uses, ...VIRGINIA_ID.steps];

function checkedOn(day: string): Rulebook {
  const recheck = <T extends { source: { checkedOn: string } }>(rule: T): T => ({
    ...rule,
    source: { ...rule.source, checkedOn: day },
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
        ? { ...item, answer: 'Yes', office: 'DMV', answeredOn: '2027-01-04' }
        : { ...item, answer: null, office: null, answeredOn: null }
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

  it('is ready to launch only when all six answers have an office and a date', () => {
    expect(VIRGINIA_ID.confirmations).toHaveLength(6);
    expect(launchReady(answered(6))).toBe(true);
    expect(launchReady(answered(5))).toBe(false);
    expect(launchReady({ ...VIRGINIA_ID, confirmations: [] })).toBe(false);
    const noOffice = answered(6);
    noOffice.confirmations[2] = { ...noOffice.confirmations[2], office: ' ' };
    expect(launchReady(noOffice)).toBe(false);
  });

  it('has no recorded answers yet', () => {
    // Delete this test when the calls are made. It keeps the gate honest until then.
    expect(launchReady(VIRGINIA_ID)).toBe(false);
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
