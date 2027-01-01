import type { GuideId } from '@pathfinder/core';

/** Where each guide lives. Fixed here, so no address or storage key comes from a request. */
export const GUIDES: Record<
  GuideId,
  { path: string; savePath: string; pendingKey: string; noun: string; route: string; offer: string }
> = {
  'va-food': {
    path: '/virginia-food',
    savePath: '/virginia-food/save',
    pendingKey: 'pf-va-food-answers',
    noun: 'food',
    route: 'food route',
    offer: 'Get food in Virginia',
  },
  'va-id': {
    path: '/virginia-id',
    savePath: '/virginia-id/save',
    pendingKey: 'pf-va-id-answers',
    noun: 'ID',
    route: 'Virginia ID route',
    offer: 'Get your Virginia ID',
  },
};

/** The open guides that wrote none of these steps. */
export const unusedGuides = (open: GuideId[], steps: Array<{ guide?: { guide: GuideId } }>) =>
  open.filter(id => !steps.some(step => step.guide?.guide === id));
