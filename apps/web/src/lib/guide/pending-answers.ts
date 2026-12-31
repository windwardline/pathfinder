import type { GuideAnswers } from '@pathfinder/core';
import { guideAnswersSchema } from './answers-schema';
import { GUIDES } from './guides';
import { pendingStore } from './pending-store';

/** The ID guide's answers, kept through sign-in. */
export const {
  store: storePending,
  read: readPending,
  clear: clearPending,
  has: hasPending,
} = pendingStore<GuideAnswers>(GUIDES['va-id'].pendingKey, guideAnswersSchema);
