import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GuideSteps } from '../src/components/guide/GuideRoute';
import { resultFor } from '../src/lib/guide/result';
import { unusedGuides } from '../src/lib/guide/guides';

const result = resultFor({ papers: ['probation-form', 'ssn-known'], born: 'virginia' }, '2026-12-31');

describe('a guide route at a glance', () => {
  it('lists each step once, with the first one open and the rest folded', () => {
    if (result.kind !== 'route') throw new Error('expected a route');
    const html = renderToStaticMarkup(
      createElement(GuideSteps, { steps: result.steps, finish: () => 'A state ID' })
    );
    const steps = html.split('<li data-step=').slice(1);
    expect(steps).toHaveLength(result.steps.length);
    expect(steps.map(step => /<details[^>]* open=""/.test(step))).toEqual(
      result.steps.map((_, index) => index === 0)
    );
    result.steps.forEach((step, index) => {
      const row = steps[index].slice(0, steps[index].indexOf('</summary>'));
      expect(row).toContain(step.title);
      const cost = step.guide.cost?.match(/^\$\d+(?: to \$\d+)?/)?.[0];
      if (cost) expect(row).toContain(cost);
    });
    expect(steps.at(-1)).toMatch(/\$\d+ to \$\d+/);
  });
});

describe('the guides still worth offering', () => {
  const step = (guide?: 'va-id' | 'va-food') => ({ ...(guide ? { guide: { guide } } : {}) });
  it('leaves out a guide already in the Route, finished steps included', () => {
    expect(unusedGuides(['va-food', 'va-id'], [step('va-id'), step()])).toEqual(['va-food']);
    expect(unusedGuides(['va-id'], [step()])).toEqual(['va-id']);
    expect(unusedGuides([], [step()])).toEqual([]);
  });
});
