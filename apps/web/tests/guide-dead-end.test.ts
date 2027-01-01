import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GuideRoute } from '../src/components/guide/GuideRoute';
import { paperNames } from '../src/lib/guide/copy';

const medicaid = paperNames['medicaid-card'].name;
const render = (props: { foodOpen?: boolean; relative?: string }, two = [medicaid]) =>
  renderToStaticMarkup(
    createElement(GuideRoute, { result: { kind: 'no-confirmed-way', one: [], two }, ...props })
  );

describe('an ID route with no confirmed way', () => {
  it('leads to the food guide, where a Medicaid card starts', () => {
    expect(render({ foodOpen: true })).toContain('href="/virginia-food"');
  });
  it('says nothing about it while that guide is closed, or when the card is already held', () => {
    expect(render({})).not.toContain('/virginia-food');
    expect(render({ foodOpen: true }, [])).not.toContain('/virginia-food');
  });
  it('does not suggest a relative to someone who said no', () => {
    expect(render({})).toContain('close relative');
    expect(render({ relative: 'no' })).not.toContain('close relative');
  });
});
