import type { FoodAnswers } from '@pathfinder/core';
import { z } from 'zod';
// The planner's list alone, so the browser never receives the database client.
import { FOOD_PAPERS } from '@pathfinder/core/src/rules/food-planner';

const applicant = {
  citizen: z.literal('yes'),
  money: z.enum(['under-150', 'rent-over', 'neither', 'unsure']),
  identity: z.array(z.enum(FOOD_PAPERS)).max(FOOD_PAPERS.length),
  ssnKnown: z.boolean(),
};

export const foodAnswersSchema: z.ZodType<FoodAnswers> = z.union([
  z.strictObject({ citizen: z.literal('no') }),
  z.strictObject({ citizen: z.literal('yes'), staying: z.literal('inside') }),
  z.strictObject({
    citizen: z.literal('yes'),
    staying: z.literal('program'),
    treatment: z.literal('no'),
  }),
  z.strictObject({ ...applicant, staying: z.enum(['housed', 'no-address']) }),
  z.strictObject({ ...applicant, staying: z.literal('program'), treatment: z.literal('yes') }),
]);
