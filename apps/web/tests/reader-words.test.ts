import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {} }) }));

import NotFound from '../src/app/not-found';
import { GuideDetails } from '../src/components/guide/GuideDetails';
import { SaveGuide } from '../src/components/guide/SaveGuide';
import { CONSTRAINT_LABELS, MATTERS, mattersLabel } from '../src/lib/fact-presentation';
import { foodResultFor } from '../src/lib/food/result';
import { resultFor } from '../src/lib/guide/result';

describe('Facts in plain words', () => {
  it('says how much a goal matters without a number', () => {
    expect(MATTERS.map(({ value }) => mattersLabel(value))).toEqual(['A lot', 'Some', 'A little']);
    expect([100, 70, 50, 20, 0].map(mattersLabel)).toEqual(['A lot', 'A lot', 'Some', 'A little', 'A little']);
  });

  it('names every kind of limit as a person would', () => {
    expect(Object.keys(CONSTRAINT_LABELS).sort()).toEqual(
      ['ACCESSIBILITY', 'AVAILABILITY', 'FINANCIAL', 'LOCATION', 'POLICY', 'TIME', 'TRANSPORTATION']
    );
    expect(Object.values(CONSTRAINT_LABELS).join()).not.toMatch(/financial|accessib|policy/i);
  });
});

describe('guide warnings', () => {
  it('puts calling first when the prison form is over 120 days old', () => {
    const result = resultFor(
      { papers: ['prison-form', 'ssn-known', 'shelter-agreement'], born: 'virginia', formIssuedOn: '2026-06-01', releasedOn: '2026-06-01' },
      '2026-12-31'
    );
    if (result.kind !== 'route') throw new Error('expected a route');
    const [step] = result.steps;
    expect(step.guide.stepKey).toBe('birth-certificate-dmv');
    expect(step.guide.why).toContain('Call before you go');
    expect(step.guide.why).not.toContain('is enough');
  });

  it('leads with Medicaid for someone still inside, and keeps the SNAP notice after it', () => {
    const result = foodResultFor({ citizen: 'yes', staying: 'inside' }, '2026-12-31');
    if (result.kind !== 'route') throw new Error('expected a route');
    const html = renderToStaticMarkup(createElement(GuideDetails, { guide: result.steps[0].guide }));
    expect(html.indexOf('Medicaid is health coverage')).toBeLessThan(html.indexOf('probation or parole'));
    expect(html).toContain('Before you apply for SNAP');
    expect(html).not.toContain('Before you do this');
  });
});

describe('pages that do not ask a signed-in person to sign in', () => {
  it('the missing page offers no account link, because it cannot know', () => {
    expect(renderToStaticMarkup(NotFound())).not.toContain('Sign in');
  });
});

describe('saving a guide', () => {
  it.each([
    [false, true],
    [true, false],
  ])('signed in %s: mentions email %s', (signedIn, mentions) => {
    const html = renderToStaticMarkup(createElement(SaveGuide, { guide: 'va-id', keep: () => {}, signedIn }));
    expect(html.includes('email')).toBe(mentions);
  });
});
