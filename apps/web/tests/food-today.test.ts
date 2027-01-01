import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { VIRGINIA_FOOD } from '@pathfinder/core';
import { FoodToday } from '../src/components/guide/FoodToday';

describe('food today', () => {
  const words = renderToStaticMarkup(createElement(FoodToday));

  it('gives a number to call and a place to look, before any question', () => {
    expect(words).toContain('href="tel:211"');
    expect(words).toContain('href="https://vafoodbanks.org/find-food/"');
  });

  it('rests on rules the weekly review checks, and shows the day they were read', () => {
    const rules = VIRGINIA_FOOD.uses.filter(rule => /\.(call-211|food-banks)$/.test(rule.id));
    expect(rules).toHaveLength(2);
    expect(words).toContain('Checked December 31, 2026');
    for (const rule of rules) expect(words).toContain(rule.source.url);
  });

  it('does not promise what the sources leave out', () => {
    expect(words).not.toMatch(/no ID|free food|open now|24/i);
  });
});
