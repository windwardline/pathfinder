import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [] }) }));

import PrivacyPage from '../src/app/privacy/page';

const html = async () => renderToStaticMarkup(await PrivacyPage());
const text = async () => (await html()).replace(/<[^>]+>/g, ' ');

describe('the privacy page', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('uses words a reader knows', async () => {
    for (const term of ['Provenance', 'extraction provider', 'candidate', 'explainable', 'Route Version']) {
      expect(await text()).not.toContain(term);
    }
  });

  it('says what is sent to the AI company, and what a deleted account leaves behind', async () => {
    expect(await text()).toContain('Groq');
    expect(await text()).toContain('We keep one record that an account was deleted.');
  });

  it('gives a private way to report a security problem', async () => {
    expect(await html()).toContain(
      'href="https://github.com/windwardline/pathfinder/security/advisories/new"'
    );
    expect(await text()).toContain('You need a free GitHub account.');
  });

  it('describes the ID guide only while it is open', async () => {
    vi.stubEnv('ID_GUIDE', '');
    expect(await text()).not.toContain('Virginia ID guide');
    vi.stubEnv('ID_GUIDE', 'on');
    expect(await text()).toContain('Virginia ID guide');
    expect(await text()).not.toMatch(/food/i);
    vi.stubEnv('FOOD_GUIDE', 'on');
    expect(await text()).toContain('Virginia food guide');
    expect(await text()).toContain('whether you are a U.S. citizen');
    expect(await text()).toContain('can show that you are in a program, or in prison or jail');
  });
});
