import { VIRGINIA_ID, launchReady, type Rulebook } from '@pathfinder/core';

/**
 * The guide shows only when its setting is on. In production the six questions
 * in the rulebook must also have answers, so the setting alone cannot open it.
 */
export function guideVisible(
  env: { ID_GUIDE?: string; VERCEL_ENV?: string } = {
    ID_GUIDE: process.env.ID_GUIDE,
    VERCEL_ENV: process.env.VERCEL_ENV,
  },
  book: Rulebook = VIRGINIA_ID
): boolean {
  return env.ID_GUIDE === 'on' && (env.VERCEL_ENV !== 'production' || launchReady(book));
}
