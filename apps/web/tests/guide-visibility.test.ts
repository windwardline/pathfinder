import { describe, expect, it } from 'vitest';
import { VIRGINIA_ID, type Rulebook } from '@pathfinder/core';
import { guideVisible } from '../src/lib/guide/visibility';

const book = (answer: string | null): Rulebook => ({
  ...VIRGINIA_ID,
  confirmations: VIRGINIA_ID.confirmations.map(item => ({
    ...item,
    answer,
    office: answer && 'DMV',
    answeredOn: answer && '2027-01-04',
  })),
});

describe('guide visibility', () => {
  it('stays hidden in production until the calls are answered', () => {
    expect(guideVisible({ ID_GUIDE: 'on', VERCEL_ENV: 'production' }, book(null))).toBe(false);
    expect(guideVisible({ ID_GUIDE: 'on', VERCEL_ENV: 'production' }, book('Yes'))).toBe(true);
  });

  it('needs the setting everywhere', () => {
    expect(guideVisible({ ID_GUIDE: 'on', VERCEL_ENV: 'preview' }, book(null))).toBe(true);
    expect(guideVisible({ VERCEL_ENV: 'production' }, book('Yes'))).toBe(false);
    expect(guideVisible({ ID_GUIDE: 'true' }, book('Yes'))).toBe(false);
  });
});
