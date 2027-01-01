import { existsSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/font/google', () => {
  const font = () => ({ variable: '' });
  return { Geist: font, Geist_Mono: font, Newsreader: font };
});

import { metadata } from '../src/app/layout';
import robots from '../src/app/robots';
import sitemap from '../src/app/sitemap';

const ORIGIN = 'https://pathfinder.windwardline.com';

describe('what other sites and apps see', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('gives a shared link a full address, a site name and a large picture', () => {
    expect(String(metadata.metadataBase)).toBe(`${ORIGIN}/`);
    expect(metadata.openGraph).toMatchObject({ siteName: 'Pathfinder', type: 'website' });
    expect(metadata.twitter).toMatchObject({ card: 'summary_large_image' });
  });

  // Next leaves apple-icon.png out of the page when the layout sets any icon itself.
  it('leaves the icons to the files in src/app', () => {
    expect(metadata.icons).toBeUndefined();
    for (const file of ['favicon.ico', 'icon.svg', 'apple-icon.png']) {
      expect(existsSync(new URL(`../src/app/${file}`, import.meta.url)), file).toBe(true);
    }
  });

  it('keeps search engines out of the API and points them at the sitemap', () => {
    expect(robots()).toEqual({
      rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/v1/'] },
      sitemap: `${ORIGIN}/sitemap.xml`,
    });
  });

  it('lists the ID guide only while it is open', () => {
    vi.stubEnv('ID_GUIDE', '');
    expect(sitemap().map(page => page.url)).toEqual([`${ORIGIN}/`, `${ORIGIN}/example`, `${ORIGIN}/privacy`]);
    vi.stubEnv('ID_GUIDE', 'on');
    expect(sitemap().map(page => page.url)).toContain(`${ORIGIN}/virginia-id`);
    expect(sitemap().map(page => page.url)).not.toContain(`${ORIGIN}/virginia-food`);
    vi.stubEnv('FOOD_GUIDE', 'on');
    expect(sitemap().map(page => page.url)).toContain(`${ORIGIN}/virginia-food`);
  });
});
