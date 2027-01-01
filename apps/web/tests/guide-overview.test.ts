import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GuideSteps } from '../src/components/guide/GuideRoute';
import { resultFor } from '../src/lib/guide/result';

const result = resultFor({ papers: ['probation-form', 'ssn-known'], born: 'virginia' }, '2026-12-31');

describe('a guide route at a glance', () => {
  it('lists every step once at the top, each linked to its details', () => {
    if (result.kind !== 'route') throw new Error('expected a route');
    const html = renderToStaticMarkup(
      createElement(GuideSteps, { steps: result.steps, finish: () => 'A state ID' })
    );
    const links = [...html.matchAll(/href="#step-([a-z-]+)"/g)].map(match => match[1]);
    expect(links).toEqual(result.steps.map(step => step.guide.stepKey));
    const cost = result.steps.find(step => step.guide.stepKey === 'state-id')?.guide.cost ?? '';
    const range = cost.match(/^\$\d+ to \$\d+/)?.[0];
    expect(range).toBeDefined();
    expect(html.slice(0, html.indexOf('id="step-'))).toContain(range);
    for (const key of links) expect(html.split(`id="step-${key}"`)).toHaveLength(2);
  });
});
