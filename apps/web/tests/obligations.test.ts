import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { activeObligations, dayHasPassed, obligationsAhead, obligationsThisWeek } from '../src/lib/obligations';

const at = (id: string, startAt: string, endAt: string | null = null) => ({
  id,
  title: id,
  startAt,
  endAt,
});

describe('Obligations shown beside the Route', () => {
  const originalZone = process.env.TZ;
  beforeEach(() => {
    process.env.TZ = 'America/New_York';
  });
  afterEach(() => {
    if (originalZone === undefined) delete process.env.TZ;
    else process.env.TZ = originalZone;
  });

  it('keeps an Obligation until its local day ends, then drops it', () => {
    // 9 AM on January 5 in New York.
    const checkIn = [at('check-in', '2027-01-05T14:00:00.000Z')];
    // 11 PM the same day is already January 6 in UTC.
    expect(obligationsAhead(checkIn, new Date('2027-01-06T04:00:00.000Z'))).toHaveLength(1);
    // Midnight, January 6 in New York.
    expect(obligationsAhead(checkIn, new Date('2027-01-06T05:00:00.000Z'))).toHaveLength(0);
  });

  it('keeps an Obligation that has started and not ended', () => {
    const program = [at('program', '2027-01-01T14:00:00.000Z', '2027-01-20T14:00:00.000Z')];
    expect(obligationsAhead(program, new Date('2027-01-10T14:00:00.000Z'))).toHaveLength(1);
  });

  it('skips an unreadable Obligation instead of failing the Route', () => {
    const good = {
      id: 'good',
      payload: {
        key: 'OBLIGATION',
        value: { title: 'Check-in', status: 'ACTIVE', startAt: '2027-01-05T14:00:00.000Z' },
      },
    };
    const broken = [undefined, null, 'text', { status: 'ACTIVE' }, { ...good.payload.value, startAt: 'soon' }];
    expect(
      activeObligations([
        ...broken.map((value, index) => ({ id: `bad-${index}`, payload: { key: 'OBLIGATION', value } })),
        good,
      ]).map(item => item.id)
    ).toEqual(['good']);
  });

  it('counts local days, not hours, across a daylight saving change', () => {
    // Clocks move forward on March 14, 2027.
    const now = new Date('2027-03-10T17:00:00.000Z');
    const list = [
      at('last-minute-of-day-seven', '2027-03-18T03:59:00.000Z'),
      at('day-eight', '2027-03-18T04:00:00.000Z'),
    ];
    expect(obligationsThisWeek(list, now).map(item => item.id)).toEqual([
      'last-minute-of-day-seven',
    ]);
  });

  it('limits Today to today and the next seven local days', () => {
    const now = new Date('2027-01-05T14:00:00.000Z');
    const list = [
      at('last-minute-of-day-seven', '2027-01-13T04:59:00.000Z'),
      at('day-eight', '2027-01-13T05:00:00.000Z'),
    ];
    expect(obligationsThisWeek(list, now).map(item => item.id)).toEqual([
      'last-minute-of-day-seven',
    ]);
  });

  it('catches a date that has passed, and allows one earlier the same day', () => {
    const now = new Date('2026-12-31T20:00:00-05:00');
    expect(dayHasPassed(new Date('2026-12-30T23:59:00-05:00'), now)).toBe(true);
    expect(dayHasPassed(new Date('2026-12-31T09:00:00-05:00'), now)).toBe(false);
    expect(dayHasPassed(new Date('2027-01-01T09:00:00-05:00'), now)).toBe(false);
  });
});
