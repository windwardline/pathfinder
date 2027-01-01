import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { StatusBadge } from '../src/components/StatusBadge';

const source = join(__dirname, '../src');
const DEFINED_TERMS = /Focus Action|(Proposed|Confirmed)( and (Proposed|Confirmed))? Facts?\b|Reroute summary/;

/** Files whose text can reach a person. The /v1 API speaks to developers and keeps the defined terms. */
const onScreen = [
  ...readdirSync(source, { recursive: true, encoding: 'utf8' })
    .filter(file => file.endsWith('.tsx'))
    .map(file => join(source, file)),
  join(source, 'lib/action-status.ts'),
  join(source, 'app/api/facts/route.ts'),
  join(source, 'app/api/route/route.ts'),
];

const withoutComments = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s+/g, ' ');

describe('plain labels', () => {
  it.each([
    ['FOCUS', 'Do this next'],
    ['PROPOSED', 'Check this'],
    ['CONFIRMED', 'You confirmed this'],
  ])('shows %s as “%s”', (status, label) => {
    expect(renderToStaticMarkup(createElement(StatusBadge, { status }))).toContain(`>${label}<`);
  });

  it('keeps the defined terms off every screen', () => {
    expect(onScreen.length).toBeGreaterThan(20);
    const found = onScreen
      .map(file => [relative(source, file), withoutComments(readFileSync(file, 'utf8')).match(DEFINED_TERMS)?.[0]])
      .filter(([, term]) => term);
    expect(found).toEqual([]);
  });
});
