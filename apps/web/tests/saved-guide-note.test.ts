import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SavedGuideNote } from '../src/components/guide/SavedGuideNote';

const render = (checkedOn: string, deadline?: string) =>
  renderToStaticMarkup(
    createElement(SavedGuideNote, { checkedOn, deadline, now: Date.parse('2027-02-01T17:00:00Z') })
  );

describe('the note under a saved guide step', () => {
  it('leads back to the guide, with no warning while everything is current', () => {
    const html = render('2026-12-31', '2027-04-03T03:59:00Z');
    expect(html).toContain('href="/virginia-id"');
    expect(html).not.toMatch(/has passed|90 days/);
  });

  it('says when the last day has passed', () => {
    expect(render('2026-12-31', '2027-01-15T04:59:00Z')).toContain('has passed');
  });

  it('says when the rule has not been checked lately', () => {
    expect(render('2026-10-01')).toContain('90 days');
  });
});
