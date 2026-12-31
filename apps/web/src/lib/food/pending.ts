import type { FoodAnswers } from '@pathfinder/core';
import { GUIDES } from '../guide/guides';
import { pendingStore } from '../guide/pending-store';
import { foodAnswersSchema } from './answers-schema';

/** The food guide's answers, kept through sign-in. */
export const pendingFood = pendingStore<FoodAnswers>(
  GUIDES['va-food'].pendingKey,
  foodAnswersSchema
);
