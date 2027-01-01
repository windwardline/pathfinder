import { describe, expect, it } from 'vitest';
import type { RouteStep } from '../src/lib/client-api';
import { dueSoon } from '../src/lib/due-soon';

const now = new Date('2026-12-31T12:00:00Z');
const step = (actionId: string, status: string, deadline?: string) =>
  ({ actionId, title: actionId, status, deadline, blockedBy: [] }) as unknown as RouteStep;

describe('due dates on Today', () => {
  it('shows a near date even when its step has to wait', () => {
    const steps = [step('warehouse', 'BLOCKED', '2027-01-04T17:00:00Z')];
    expect(dueSoon(steps, now).map(item => item.actionId)).toEqual(['warehouse']);
  });

  it('puts the soonest first and keeps a date that has passed', () => {
    const steps = [
      step('later', 'UPCOMING', '2027-01-08T17:00:00Z'),
      step('passed', 'BLOCKED', '2026-12-30T17:00:00Z'),
      step('sooner', 'BLOCKED', '2027-01-04T17:00:00Z'),
    ];
    expect(dueSoon(steps, now).map(item => item.actionId)).toEqual(['passed', 'sooner', 'later']);
  });

  it('leaves out the step already shown in full, finished steps, and far or missing dates', () => {
    const steps = [
      step('focus', 'FOCUS', '2027-01-02T17:00:00Z'),
      step('done', 'COMPLETED', '2027-01-02T17:00:00Z'),
      step('far', 'UPCOMING', '2027-02-20T17:00:00Z'),
      step('none', 'UPCOMING'),
    ];
    expect(dueSoon(steps, now)).toEqual([]);
  });
});
