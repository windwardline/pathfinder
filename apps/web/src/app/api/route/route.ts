import { FactStatus, GraphVersionError } from '@pathfinder/core';
import { auth } from '@/auth';
import { apiError, apiSuccess, correlationId } from '@/lib/api-response';
import {
  ENGINE_VERSION,
  RULE_SET_VERSION,
  loadCurrentRoute,
  loadFactRows,
  toDomainFact,
} from '@/lib/route-service';
import { isDemonstration } from '@/lib/demonstration';
import { activeObligations } from '@/lib/obligations';
import { emitOperationalEvent } from '@/lib/telemetry';
import { APP_VERSION, SCHEMA_VERSION } from '@/lib/release';
import { logFailure } from '@/lib/log-failure';

/** Returns the current published Route Version. Reads never publish or mutate. */
export async function GET(request?: Request) {
  const correlation = correlationId(request);
  const startedAt = performance.now();
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return apiError({
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'Unauthorized',
        correlationId: correlation,
      });
    }

    const rows = await loadFactRows(session.user.id);
    const route = await loadCurrentRoute(session.user.id);
    const demonstration = rows.length > 0 && (await isDemonstration(session.user.id));
    const confirmedRows = rows.filter(row => row.status === FactStatus.Confirmed);
    emitOperationalEvent({
      correlationId: correlation,
      service: 'route-engine',
      operation: 'route_generation',
      outcome: 'success',
      durationMs: performance.now() - startedAt,
      httpStatus: 200,
      routeStatus: route.status,
    });
    return apiSuccess(
      {
        route: {
          id: route.id,
          status: route.status,
          focusActionId: route.focusActionId ?? null,
          steps: route.steps,
          createdAt: route.createdAt,
        },
        // Read from current Facts, not the published Route: an Obligation that
        // changes no step publishes no new Route Version.
        obligations: activeObligations(
          confirmedRows.flatMap(row => toDomainFact(row) ?? [])
        ),
        proposedCount: rows.filter(row => row.status === FactStatus.Proposed).length,
        confirmedCount: confirmedRows.length,
        demonstration,
        versions: {
          application: APP_VERSION,
          schema: SCHEMA_VERSION,
          engine: ENGINE_VERSION,
          ruleSet: RULE_SET_VERSION,
        },
      },
      request,
      200,
      correlation
    );
  } catch (error) {
    emitOperationalEvent({
      correlationId: correlation,
      service: 'route-engine',
      operation: 'route_generation',
      outcome: 'failure',
      durationMs: performance.now() - startedAt,
      httpStatus: error instanceof GraphVersionError ? 422 : 500,
    });
    if (error instanceof GraphVersionError) {
      logFailure('Route engine rejected the confirmed Fact set', error);
      return apiError({
        status: 422,
        code: 'INVALID_ROUTE_INPUT',
        message:
          'Your Route could not be updated because some of the Facts you confirmed conflict. Your last valid Route is unchanged.',
        correlationId: correlation,
      });
    }
    logFailure('GET /api/route', error);
    return apiError({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'The Route could not be loaded. Please try again.',
      retryable: true,
      correlationId: correlation,
    });
  }
}
