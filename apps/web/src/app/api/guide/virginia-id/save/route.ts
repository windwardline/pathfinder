import { db } from '@pathfinder/core';
import { z } from 'zod';
import { auth } from '@/auth';
import { apiError, apiSuccess, correlationId } from '@/lib/api-response';
import { guideAnswersSchema } from '@/lib/guide/answers-schema';
import { GuideSaveError, saveGuideRoute } from '@/lib/guide/save';
import { guideVisible } from '@/lib/guide/visibility';
import { IdempotencyConflictError, withIdempotency } from '@/lib/idempotency';
import { checkRateLimit } from '@/lib/rate-limit';
import { emitOperationalEvent } from '@/lib/telemetry';
import { logFailure } from '@/lib/log-failure';

const saveSchema = z.strictObject({
  answers: guideAnswersSchema,
  replaceExisting: z.boolean().default(false),
  idempotencyKey: z.string().uuid(),
});

export async function POST(request: Request) {
  const correlation = correlationId(request);
  const startedAt = performance.now();
  const reject = (status: number, code: string, message: string, retryable = false) =>
    apiError({ status, code, message, retryable, correlationId: correlation });

  if (!guideVisible()) return reject(404, 'NOT_FOUND', 'Not found');
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return reject(401, 'UNAUTHORIZED', 'Unauthorized');
  if (!(await checkRateLimit(`guide-save:${userId}`, 30, 60_000))) {
    return reject(429, 'RATE_LIMITED', 'Too many saves. Please wait a moment.', true);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return reject(400, 'INVALID_JSON', 'Invalid JSON body');
  }
  const parsed = saveSchema.safeParse(body);
  if (!parsed.success) return reject(400, 'INVALID_REQUEST', 'Invalid request');
  const { answers, replaceExisting, idempotencyKey } = parsed.data;

  // Telemetry carries the outcome only, never an answer.
  const emit = (outcome: 'success' | 'rejected' | 'failure', httpStatus: number) =>
    emitOperationalEvent({
      correlationId: correlation,
      service: 'facts',
      operation: 'guide_save',
      outcome,
      durationMs: performance.now() - startedAt,
      httpStatus,
    });

  try {
    const result = await db.transaction(async tx =>
      withIdempotency(
        tx,
        { userId, operationType: 'GUIDE_SAVE', idempotencyKey, request: parsed.data },
        () => saveGuideRoute(tx, { userId, answers, replaceExisting, correlationId: correlation })
      )
    );
    emit('success', 200);
    return apiSuccess(
      { ...result.value, idempotent_replay: result.replayed },
      request,
      200,
      correlation
    );
  } catch (error) {
    if (error instanceof GuideSaveError) {
      emit('rejected', error.status);
      return reject(error.status, error.code, error.publicMessage);
    }
    if (error instanceof IdempotencyConflictError) {
      emit('rejected', 409);
      return reject(409, 'IDEMPOTENCY_CONFLICT', error.message);
    }
    emit('failure', 500);
    logFailure('POST /api/guide/virginia-id/save', error);
    return reject(500, 'INTERNAL_ERROR', 'Your route could not be saved. Please try again.', true);
  }
}
