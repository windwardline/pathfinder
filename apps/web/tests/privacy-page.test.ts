import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PrivacyPage from '../src/app/privacy/page';

const text = () => renderToStaticMarkup(PrivacyPage()).replace(/<[^>]+>/g, ' ');

describe('the privacy page', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('uses words a reader knows', () => {
    for (const term of ['Provenance', 'extraction provider', 'candidate', 'explainable', 'Route Version']) {
      expect(text()).not.toContain(term);
    }
  });

  it('says what is sent to the AI company, and what a deleted account leaves behind', () => {
    expect(text()).toContain('Groq');
    expect(text()).toContain('We keep one record that an account was deleted.');
  });

  it('gives a private way to report a security problem', () => {
    expect(renderToStaticMarkup(PrivacyPage())).toContain(
      'href="https://github.com/windwardline/pathfinder/security/advisories/new"'
    );
    expect(text()).toContain('You need a free GitHub account.');
  });

  it('describes the ID guide only while it is open', () => {
    vi.stubEnv('ID_GUIDE', '');
    expect(text()).not.toContain('Virginia ID guide');
    vi.stubEnv('ID_GUIDE', 'on');
    expect(text()).toContain('Virginia ID guide');
    expect(text()).not.toMatch(/food/i);
    vi.stubEnv('FOOD_GUIDE', 'on');
    expect(text()).toContain('Virginia food guide');
    expect(text()).toContain('whether you are a U.S. citizen');
    expect(text()).toContain('can show that you are in a program, or in prison or jail');
  });
});
