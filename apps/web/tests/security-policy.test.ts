import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const policy = readFileSync(join(__dirname, '../../../SECURITY.md'), 'utf8');

describe('SECURITY.md', () => {
  it('names the production site and no other web address, as the fleet check requires', () => {
    const urls = (policy.match(/https:\/\/[^\s`<>()"\]]+/g) ?? []).map(url => url.replace(/[.,;:]+$/, ''));
    expect([...new Set(urls)]).toEqual(['https://pathfinder.windwardline.com']);
  });

  it('says how to report a vulnerability in private', () => {
    expect(policy).toContain('Security → Report a vulnerability');
  });
});
