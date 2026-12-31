import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
    expect(html).toContain('href="/signin"');
  });

  it('shows real steps from the guide as its example', async () => {
    vi.stubEnv('ID_GUIDE', 'on');
    const html = await render();
    expect(html).toContain('Get your birth certificate');
    expect(html).toContain('Apply for your state ID');
  });

  it('sends a signed-out visitor to sign in while the guide is hidden', async () => {
    vi.stubEnv('ID_GUIDE', '');
    await expect(render()).rejects.toThrow('redirect:/signin');
  });

  it.each(['on', ''])('shows Today to a signed-in person with the guide set to "%s"', async setting => {
    vi.stubEnv('ID_GUIDE', setting);
    session = { user: { id: 'u', email: 'u@example.invalid' } };
    expect(await render()).toBe('app shell');
  });
});
