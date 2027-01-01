import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PublicFrame } from '../src/components/guide/PublicFrame';
import { playExample } from '../src/lib/example-route';
import { FACT_TYPE_LABELS } from '../src/lib/fact-presentation';

describe('words a reader knows', () => {
  it('names who runs the site, with a way to reach them', () => {
    const html = renderToStaticMarkup(createElement(PublicFrame, null, 'x'));
    expect(html).toContain('Windward Line');
    expect(html).not.toMatch(/michael|peacock/i);
    expect(html).toContain('href="https://windwardline.com"');
    expect(html).toContain('href="mailto:help@windwardline.com?subject=%5BPathfinder%5D%20Help"');
  });

  it('calls each kind of Fact by a plain name', () => {
    expect(Object.keys(FACT_TYPE_LABELS).sort()).toEqual(
      ['ACTION', 'BLOCKER', 'CONSTRAINT', 'DEADLINE', 'GOAL', 'OBLIGATION', 'REQUIREMENT']
    );
    for (const word of ['Obligation', 'Constraint', 'Requirement']) {
      expect(Object.values(FACT_TYPE_LABELS)).not.toContain(word);
    }
  });

  it('ties the example’s reasons to the change just made', () => {
    const before = playExample([]);
    const after = playExample(['deadline']);
    const first = (played: typeof before) => played.open[0];
    expect(first(after).title).toBe(first(before).title);
    expect(first(after).explanation).not.toBe(first(before).explanation);
    expect(first(after).explanation).toContain('which has a due date');
  });
});
