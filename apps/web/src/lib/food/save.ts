import { VIRGINIA_FOOD, type FoodAnswers } from '@pathfinder/core';
import { virginiaToday } from '../guide/answers';
import { savePlannedRoute, type GuideSave, type SaveInput } from '../guide/save';
import type { DatabaseExecutor } from '../route-service';
import { planFoodRoute } from './result';

/** Works the food route out again from the answers and saves it. */
export async function saveFoodRoute(
  tx: DatabaseExecutor,
  input: SaveInput<FoodAnswers>
): Promise<GuideSave> {
  const now = new Date();
  return savePlannedRoute(tx, {
    ...input,
    guide: 'va-food',
    rulebookVersion: VIRGINIA_FOOD.version,
    planned: planFoodRoute(input.answers, virginiaToday(now), {
      now,
      newId: () => crypto.randomUUID(),
    }),
    now,
  });
}
