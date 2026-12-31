import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { obligationsAhead, obligationsThisWeek } from '../src/lib/obligations';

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

  it('limits Today to the next seven local days', () => {
    const now = new Date('2027-01-05T14:00:00.000Z');
    const list = [
      at('last-minute-of-day-seven', '2027-01-13T04:59:00.000Z'),
      at('day-eight', '2027-01-13T05:00:00.000Z'),
    ];
    expect(obligationsThisWeek(list, now).map(item => item.id)).toEqual([
      'last-minute-of-day-seven',
    ]);
  });
});
