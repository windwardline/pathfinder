import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Loading } from '../src/components/Loading';

describe('a page that is still loading', () => {
  it('carries its own way out, for when the scripts never arrive', () => {
    const words = renderToStaticMarkup(createElement(Loading, { label: 'Loading your Route' }));
    expect(words).toContain('aria-label="Loading your Route"');
    expect(words).toMatch(/class="[^"]*shows-late[^"]*"/);
    expect(words).toMatch(/<a [^>]*href=""[^>]*>Reload the page<\/a>/);
  });
});
