import { foodAnswersSchema } from '@/lib/food/answers-schema';
import { saveFoodRoute } from '@/lib/food/save';
import { guideSaveHandler } from '@/lib/guide/save-handler';
import { foodGuideVisible } from '@/lib/guide/visibility';

export const POST = guideSaveHandler({
  path: '/api/guide/virginia-food/save',
  visible: foodGuideVisible,
  answers: foodAnswersSchema,
  save: saveFoodRoute,
});
