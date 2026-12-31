import { guideAnswersSchema } from '@/lib/guide/answers-schema';
import { saveGuideRoute } from '@/lib/guide/save';
import { guideSaveHandler } from '@/lib/guide/save-handler';
import { guideVisible } from '@/lib/guide/visibility';

export const POST = guideSaveHandler({
  path: '/api/guide/virginia-id/save',
  visible: guideVisible,
  answers: guideAnswersSchema,
  save: saveGuideRoute,
});
