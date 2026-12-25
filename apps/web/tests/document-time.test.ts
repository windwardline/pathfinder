import { describe, expect, it } from 'vitest';
import { documentTimeToInstant, resolveDocumentTimes } from '@/lib/document-time';

const NY = 'America/New_York';

describe('document times', () => {
  it('reads a time as the reader’s local time, on both sides of daylight saving', () => {
    expect(documentTimeToInstant('2027-04-06T09:30', NY)).toBe('2027-04-06T13:30:00.000Z');
    expect(documentTimeToInstant('2027-01-06T09:30:00', NY)).toBe('2027-01-06T14:30:00.000Z');
    expect(documentTimeToInstant('2027-04-06T09:30', 'America/Los_Angeles')).toBe('2027-04-06T16:30:00.000Z');
  });

  // The model is told to give no zone. When it adds one anyway it is a guess,
  // and believing it showed a 9:30 AM supervision visit at 5:30 AM.
  it('ignores a zone the model added', () => {
    expect(documentTimeToInstant('2027-04-06T09:30:00Z', NY)).toBe('2027-04-06T13:30:00.000Z');
    expect(documentTimeToInstant('2027-04-06T09:30:00+00:00', NY)).toBe('2027-04-06T13:30:00.000Z');
  });

  it('keeps a date-only value on its own local day', () => {
    expect(documentTimeToInstant('2027-03-12', NY)).toBe('2027-03-12T05:00:00.000Z');
    expect(documentTimeToInstant('2027-03-12', NY, 'end')).toBe('2027-03-13T04:59:00.000Z');
  });

  it('leaves anything that is not a real date for validation to reject', () => {
    for (const bad of ['May 4', '2027-02-30', '2027-13-01', '2027-04-06T25:00', '', null, 7]) {
      expect(documentTimeToInstant(bad, NY)).toBe(bad);
    }
  });

  it('resolves only the time fields, and a deadline day to its end', () => {
    expect(
      resolveDocumentTimes(
        { facts: [{ factType: 'DEADLINE', title: '2027-03-12', dueAt: '2027-03-12' }, { factType: 'OBLIGATION', startAt: '2027-04-06T09:30' }] },
        NY
      )
    ).toEqual({
      facts: [
        { factType: 'DEADLINE', title: '2027-03-12', dueAt: '2027-03-13T04:59:00.000Z' },
        { factType: 'OBLIGATION', startAt: '2027-04-06T13:30:00.000Z' },
      ],
    });
    expect(resolveDocumentTimes({ facts: 'x' }, NY)).toEqual({ facts: 'x' });
    expect(resolveDocumentTimes(null, NY)).toBe(null);
  });
});
