import {
  FactStatus,
  RerouteReason,
  db,
  factEvents,
  facts as factsTable,
} from '@pathfinder/core';
import { and, eq } from 'drizzle-orm';
import { auth } from '@/auth';
import { actionStatusSchema } from '@/lib/validation';
import {
  loadConfirmedFacts,
  buildRoute,
  recordReroute,
  recordProvenance,
} from '@/lib/route-service';
import { checkRateLimit } from '@/lib/rate-limit';
import { apiError, apiSuccess, correlationId } from '@/lib/api-response';
import { recordAuditEvent } from '@/lib/audit';
import { IdempotencyConflictError, withIdempotency } from '@/lib/idempotency';
import { emitOperationalEvent } from '@/lib/telemetry';
import { logFailure } from '@/lib/log-failure';
import { refuseCrossSite } from '@/lib/same-origin';

class ActionMutationError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    public readonly publicMessage: string
  ) {
    super(publicMessage);
  }
}

const CHANGES = {
  complete: {
    from: 'OPEN',
    to: 'COMPLETED',
    operationType: 'ACTION_COMPLETE',
    eventType: 'ACTION_COMPLETE',
    auditType: 'ACTION_COMPLETED',
    provenance: 'user_completion',
    reason: RerouteReason.ACTION_COMPLETED,
    operation: 'action_completion',
    wrongFact: 'Only Actions from Confirmed Facts can be completed.',
    wrongState: 'This Action is already completed.',
    concurrent: 'This Action changed before completion finished.',
    failure: 'The Action could not be completed. Please try again.',
  },
  reopen: {
    from: 'COMPLETED',
    to: 'OPEN',
    operationType: 'ACTION_REOPEN',
    eventType: 'ACTION_REOPEN',
    auditType: 'ACTION_REOPENED',
    provenance: 'user_reopening',
    reason: RerouteReason.ACTION_REOPENED,
    operation: 'action_reopening',
    wrongFact: 'Only Actions from Confirmed Facts can be reopened.',
    wrongState: 'This Action is not completed.',
    concurrent: 'This Action changed before reopening finished.',
    failure: 'The Action could not be reopened. Please try again.',
  },
} as const;

/** Completes or reopens an Action and atomically publishes its structured Reroute. */
export async function changeActionStatus(request: Request, mutation: keyof typeof CHANGES) {
  const refused = refuseCrossSite(request);
  if (refused) return refused;
  const change = CHANGES[mutation];
  const correlation = correlationId(request);
  const startedAt = performance.now();
  const session = await auth();
  if (!session?.user?.id) {
    return apiError({
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Unauthorized',
      correlationId: correlation,
    });
  }
  const userId = session.user.id;

  if (!(await checkRateLimit(`complete:${userId}`, 30, 60_000))) {
    return apiError({
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Too many Action updates. Please wait a moment.',
      retryable: true,
      correlationId: correlation,
    });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError({
      status: 400,
      code: 'INVALID_JSON',
      message: 'Invalid JSON body',
      correlationId: correlation,
    });
  }
  const parsed = actionStatusSchema.safeParse(body);
  if (!parsed.success) {
    return apiError({
      status: 400,
      code: 'INVALID_REQUEST',
      message: 'Invalid request',
      correlationId: correlation,
    });
  }
  const { actionId, idempotencyKey } = parsed.data;

  try {
    const result = await db.transaction(async tx =>
      withIdempotency(
        tx,
        {
          userId,
          operationType: change.operationType,
          idempotencyKey,
          request: parsed.data,
        },
        async () => {
          const [existing] = await tx
            .select()
            .from(factsTable)
            .where(and(eq(factsTable.id, actionId), eq(factsTable.userId, userId)))
            .limit(1);
          if (!existing) {
            throw new ActionMutationError(404, 'ACTION_NOT_FOUND', 'Action not found');
          }
          if (existing.status !== FactStatus.Confirmed) {
            throw new ActionMutationError(
              409,
              'INVALID_FACT_STATE',
              change.wrongFact
            );
          }

          let payload: { key?: string; value?: { status?: string } };
          try {
            payload = JSON.parse(existing.factText);
          } catch {
            throw new ActionMutationError(422, 'INVALID_FACT_VALUE', 'This Fact is not an Action.');
          }
          if (payload?.key !== 'ACTION' || typeof payload.value !== 'object' || !payload.value) {
            throw new ActionMutationError(422, 'INVALID_FACT_VALUE', 'This Fact is not an Action.');
          }
          if (payload.value.status !== change.from) {
            throw new ActionMutationError(409, 'INVALID_FACT_STATE', change.wrongState);
          }

          const factsBefore = await loadConfirmedFacts(userId, tx);
          const routeBefore = buildRoute(factsBefore);
          payload.value.status = change.to;
          const [updated] = await tx
            .update(factsTable)
            .set({
              factText: JSON.stringify(payload),
              version: existing.version + 1,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(factsTable.id, actionId),
                eq(factsTable.userId, userId),
                eq(factsTable.status, FactStatus.Confirmed),
                eq(factsTable.version, existing.version)
              )
            )
            .returning();
          if (!updated) {
            throw new ActionMutationError(
              409,
              'CONCURRENT_MUTATION',
              change.concurrent
            );
          }

          await recordProvenance(actionId, change.provenance, 100, undefined, tx);
          await tx.insert(factEvents).values({
            factId: actionId,
            userId,
            eventType: change.eventType,
            actorId: userId,
          });
          const factsAfter = await loadConfirmedFacts(userId, tx);
          const reroute = await recordReroute(
            tx,
            userId,
            change.reason,
            routeBefore,
            buildRoute(factsAfter),
            factsBefore,
            factsAfter,
            actionId
          );
          await recordAuditEvent(
            {
              userId,
              actorId: userId,
              eventType: change.auditType,
              resourceType: 'ACTION',
              resourceId: actionId,
              correlationId: correlation,
            },
            tx
          );
          return { factId: updated.id, reroute };
        }
      )
    );

    emitOperationalEvent({
      correlationId: correlation,
      service: 'facts',
      operation: change.operation,
      outcome: 'success',
      durationMs: performance.now() - startedAt,
      httpStatus: 200,
      mutation,
      factType: 'ACTION',
      rerouteCreated: result.value.reroute != null,
    });
    return apiSuccess(
      { ...result.value, idempotent_replay: result.replayed },
      request,
      200,
      correlation
    );
  } catch (error) {
    emitOperationalEvent({
      correlationId: correlation,
      service: 'facts',
      operation: change.operation,
      outcome: error instanceof ActionMutationError || error instanceof IdempotencyConflictError ? 'rejected' : 'failure',
      durationMs: performance.now() - startedAt,
      httpStatus: error instanceof ActionMutationError ? error.status : error instanceof IdempotencyConflictError ? 409 : 500,
      mutation,
      factType: 'ACTION',
    });
    if (error instanceof ActionMutationError) {
      return apiError({
        status: error.status,
        code: error.code,
        message: error.publicMessage,
        correlationId: correlation,
      });
    }
    if (error instanceof IdempotencyConflictError) {
      return apiError({
        status: 409,
        code: 'IDEMPOTENCY_CONFLICT',
        message: error.message,
        correlationId: correlation,
      });
    }
    logFailure(`POST /api/actions/${mutation}`, error);
    return apiError({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: change.failure,
      retryable: true,
      correlationId: correlation,
    });
  }
}
