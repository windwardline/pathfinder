import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

let session: { user: { id: string; email: string } } | null = null;
vi.mock('@/auth', () => ({ auth: vi.fn(async () => session) }));
vi.mock('next/navigation', async original => ({
  ...(await original<typeof import('next/navigation')>()),
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
}));
vi.mock('../src/components/AppShell', () => ({ AppShell: () => 'app shell' }));

import HomePage from '../src/app/page';
import { EmptyState } from '../src/components/EmptyState';
import { PublicFrame } from '../src/components/guide/PublicFrame';
import { hasSessionCookie } from '../src/lib/session-cookie';

const render = async () => renderToStaticMarkup(await HomePage());

describe('the home page', () => {
  beforeEach(() => {
    session = null;
  });
  afterEach(() => vi.unstubAllEnvs());

  it('tells a signed-out visitor what Pathfinder does and offers the guide', async () => {
    vi.stubEnv('ID_GUIDE', 'on');
    const html = await render();
    expect(html).toContain(
      'Pathfinder builds your reentry route by showing what comes next, why it comes next, and what it unlocks.'
    );
    expect(html).toMatch(/href="\/virginia-id"[^>]*>Get your Virginia ID/);
    expect(html).toContain('href="/example"');
    expect(html).toContain('href="/signin"');
  });

  it('shows real steps from the guide as its example', async () => {
    vi.stubEnv('ID_GUIDE', 'on');
    const html = await render();
    expect(html).toContain('Get your birth certificate');
    expect(html).toContain('Apply for your state ID');
    // The list a step talks about is not on this page.
    expect(html).not.toContain('this list');
  });

  it('offers food first, then the ID, when both guides are open', async () => {
    vi.stubEnv('ID_GUIDE', 'on');
    vi.stubEnv('FOOD_GUIDE', 'on');
    const html = await render();
    const links = [...html.matchAll(/href="(\/virginia-[a-z]+)"/g)].map(match => match[1]);
    expect(links).toEqual(['/virginia-food', '/virginia-id']);
    expect(html).toMatch(/>Get food</);
    expect(html).toContain('Apply for your state ID');
  });

  it('works with the food guide alone', async () => {
    vi.stubEnv('ID_GUIDE', '');
    vi.stubEnv('FOOD_GUIDE', 'on');
    const html = await render();
    expect(html).toContain('href="/virginia-food"');
    expect(html).not.toContain('/virginia-id');
    expect(html).not.toContain('Apply for your state ID');
  });

  it('never mentions food while that guide is hidden', async () => {
    vi.stubEnv('ID_GUIDE', 'on');
    vi.stubEnv('FOOD_GUIDE', '');
    expect(await render()).not.toMatch(/food|SNAP/i);
  });

  it('explains itself to a signed-out visitor while the guide is hidden, and never mentions the guide', async () => {
    vi.stubEnv('ID_GUIDE', '');
    const html = await render();
    expect(html).toContain(
      'Pathfinder builds your reentry route by showing what comes next, why it comes next, and what it unlocks.'
    );
    expect(html).toMatch(/href="\/signin"[^>]*>Start your Route/);
    expect(html).not.toContain('Virginia');
    expect(html).not.toContain('/virginia-id');
  });

  it('shows a Route the engine ordered as its example while the guide is hidden', async () => {
    vi.stubEnv('ID_GUIDE', '');
    const html = await render();
    expect(html).toContain('made-up person');
    const steps = [...html.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map(match => match[1]);
    expect(steps[0]).toBe('Get a state ID');
    expect(steps).toHaveLength(5);
    expect(html).toContain('This comes next because it is required before “Apply for housing at Riverside Commons.”');
    expect(html).toContain('You can do this after “Get a state ID.”');
  });

  it.each(['on', ''])('shows Today to a signed-in person with the guide set to "%s"', async setting => {
    vi.stubEnv('ID_GUIDE', setting);
    session = { user: { id: 'u', email: 'u@example.invalid' } };
    expect(await render()).toBe('app shell');
  });
});

describe('the blank signed-in screen', () => {
  const blank = (guides: ('va-food' | 'va-id')[]) =>
    renderToStaticMarkup(createElement(EmptyState, { kind: 'no-facts', guides }));

  it('offers each open guide, food first, and always a way to add facts', () => {
    const both = blank(['va-food', 'va-id']);
    expect([...both.matchAll(/href="([^"]+)"/g)].map(match => match[1])).toEqual([
      '/virginia-food',
      '/virginia-id',
      '/facts',
    ]);
    expect(blank(['va-id'])).not.toMatch(/food/i);
    expect(blank([])).toContain('Your Route starts with a fact');
  });
});

describe('the public header', () => {
  it('offers sign-in to a visitor and the Route to someone signed in', () => {
    expect(renderToStaticMarkup(PublicFrame({ children: null }))).toContain('>Sign in<');
    const signedIn = renderToStaticMarkup(PublicFrame({ children: null, signedIn: true }));
    expect(signedIn).toContain('>Your Route<');
    expect(signedIn).not.toContain('>Sign in<');
  });

  it.each([
    ['authjs.session-token', true],
    ['__Secure-authjs.session-token', true],
    ['pf-theme', false],
  ])('reads %s without a database call', (name, expected) => {
    expect(hasSessionCookie([{ name }])).toBe(expected);
  });
});
