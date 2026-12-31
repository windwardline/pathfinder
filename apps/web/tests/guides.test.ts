import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { GuideRecord } from '@pathfinder/core';
import { GuideDetails } from '../src/components/guide/GuideDetails';
import { SavedGuideNote } from '../src/components/guide/SavedGuideNote';
import { afterSignIn } from '../src/lib/after-sign-in';
import { GUIDES } from '../src/lib/guide/guides';
import { clearAllPending, dropOldPending } from '../src/lib/guide/pending-age';

const HOUR = 3_600_000;
const keys = Object.values(GUIDES).map(guide => guide.pendingKey);

function memory() {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

describe('answers from more than one guide', () => {
  it('are kept apart', () => {
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(2);
  });

  it('are each erased on their own day', () => {
    const storage = memory();
    storage.setItem(keys[0], JSON.stringify({ savedAt: 0 }));
    storage.setItem(keys[1], JSON.stringify({ savedAt: 10 * HOUR }));
    dropOldPending(storage, 25 * HOUR);
    expect([...storage.items.keys()]).toEqual([keys[1]]);
  });

  it('are all erased on sign-out, and nothing else is', () => {
    const storage = memory();
    for (const key of [...keys, 'theme']) storage.setItem(key, '{}');
    clearAllPending(storage);
    expect([...storage.items.keys()]).toEqual(['theme']);
  });
});

describe('returning from sign-in', () => {
  it('accepts each guide’s own save page and nothing near it', () => {
    expect(afterSignIn('/virginia-id/save')).toBe('/virginia-id/save');
    expect(afterSignIn('/virginia-food/save')).toBe('/virginia-food/save');
    expect(afterSignIn('/virginia-food')).toBe('/');
    expect(afterSignIn('/virginia-food/save?x=1')).toBe('/');
  });
});

describe('a saved step', () => {
  const record: GuideRecord = {
    guide: 'va-food',
    planHash: 'hash',
    ruleId: 'rule',
    stepKey: 'apply',
    rulebookVersion: 'va-food/1',
    why: 'Because.',
    bring: [],
    goTo: 'The office',
    notes: [],
    source: { label: 'Manual', url: 'https://dss.virginia.gov/', edition: '1', checkedOn: '2026-12-31' },
  };
  const html = (guide: GuideRecord) => renderToStaticMarkup(createElement(GuideDetails, { guide }));

  it('shows its notice before its instructions', () => {
    const page = html({ ...record, notice: 'Read this first.' });
    expect(page.indexOf('Read this first.')).toBeGreaterThan(-1);
    expect(page.indexOf('Read this first.')).toBeLessThan(page.indexOf('The office'));
  });

  it('still displays when it was saved before notices existed', () => {
    expect(html(record)).toContain('The office');
    expect(html(record)).not.toContain('Before you');
  });

  it('leads back to the guide that wrote it', () => {
    const note = (guide: 'va-id' | 'va-food') =>
      renderToStaticMarkup(
        createElement(SavedGuideNote, { guide, checkedOn: '2026-12-31', now: Date.parse('2027-01-02') })
      );
    expect(note('va-food')).toContain('href="/virginia-food"');
    expect(note('va-id')).toContain('href="/virginia-id"');
  });
});
