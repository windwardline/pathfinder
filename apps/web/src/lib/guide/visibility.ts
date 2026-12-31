import { VIRGINIA_FOOD, VIRGINIA_ID, launchReady, type GuideId, type RuleSet } from '@pathfinder/core';

/**
 * The guide shows only when its setting is on. In production the questions
 * in the rulebook must also have answers, so the setting alone cannot open it.
 */
export function guideVisible(
  env: { ID_GUIDE?: string; VERCEL_ENV?: string } = {
    ID_GUIDE: process.env.ID_GUIDE,
    VERCEL_ENV: process.env.VERCEL_ENV,
  },
  book: RuleSet = VIRGINIA_ID
): boolean {
  return env.ID_GUIDE === 'on' && (env.VERCEL_ENV !== 'production' || launchReady(book));
}

/** The food guide's own setting, under the same rule. */
export function foodGuideVisible(
  env: { FOOD_GUIDE?: string; VERCEL_ENV?: string } = {
    FOOD_GUIDE: process.env.FOOD_GUIDE,
    VERCEL_ENV: process.env.VERCEL_ENV,
  },
  book: RuleSet = VIRGINIA_FOOD
): boolean {
  return guideVisible({ ID_GUIDE: env.FOOD_GUIDE, VERCEL_ENV: env.VERCEL_ENV }, book);
}

/** The guides a person can open now. Food comes first, because it can be done the same day. */
export function openGuides(): GuideId[] {
  return [
    ...(foodGuideVisible() ? (['va-food'] as const) : []),
    ...(guideVisible() ? (['va-id'] as const) : []),
  ];
}
