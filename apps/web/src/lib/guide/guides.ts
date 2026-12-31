import type { GuideId } from '@pathfinder/core';

/** Where each guide lives. Fixed here, so no address or storage key comes from a request. */
export const GUIDES: Record<
  GuideId,
  { path: string; savePath: string; pendingKey: string; noun: string; route: string }
> = {
  'va-food': {
    path: '/virginia-food',
    savePath: '/virginia-food/save',
    pendingKey: 'pf-va-food-answers',
    noun: 'food',
    route: 'food route',
  },
  'va-id': {
    path: '/virginia-id',
    savePath: '/virginia-id/save',
    pendingKey: 'pf-va-id-answers',
    noun: 'ID',
    route: 'Virginia ID route',
  },
};
