import {
  FactStatus,
  RerouteReason,
  VIRGINIA_ID,
  factEvents,
  facts as factsTable,
  type Fact,
  type GuideAnswers,
  type GuideMarker,
} from '@pathfinder/core';
import { and, eq, sql } from 'drizzle-orm';
import { recordAuditEvent } from '../audit';
import { followCorrections, referencedIds } from '../fact-references';
import {
  buildRoute,
  loadConfirmedFacts,
  loadCorrections,
  loadFactRows,
  recordProvenance,
  recordReroute,
  toDomainFact,
  type DatabaseExecutor,
  type RerouteRecord,
} from '../route-service';
import { virginiaToday } from './answers';
import { planFor } from './result';

export class GuideSaveError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    public readonly publicMessage: string
  ) {
    super(publicMessage);
  }
}

export interface GuideSave {
  outcome: 'saved' | 'unchanged' | 'replaced';
  reroute: RerouteRecord | null;
}

const markerOf = (fact: Fact): GuideMarker | undefined => fact.payload.guide;
const isAction = (fact: Fact) => fact.payload.key === 'ACTION';
const isDone = (fact: Fact) => isAction(fact) && fact.payload.value.status === 'COMPLETED';

/**
 * Makes the route for these answers the account's one current guide route.
 * The steps are always worked out here, never taken from the request. Finished
 * steps stay, and Facts the person added are never changed.
 */
export async function saveGuideRoute(
  tx: DatabaseExecutor,
  input: { userId: string; answers: GuideAnswers; replaceExisting: boolean; correlationId: string }
): Promise<GuideSave> {
  const { userId } = input;
  const now = new Date();
  const planned = planFor(input.answers, virginiaToday(now), {
    now,
    newId: () => crypto.randomUUID(),
  });
  if ('kind' in planned) {
    throw new GuideSaveError(422, 'NO_ROUTE', 'These answers do not lead to a route we can save.');
  }

  // Two tabs saving at once take turns.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
  const before = await loadConfirmedFacts(userId, tx);
  const saved = before.filter(fact => markerOf(fact)?.guide === 'va-id');
  const done = saved.filter(isDone);
  const current = saved.filter(fact => !isDone(fact));
  const isSamePlan = (fact: Fact) => markerOf(fact)?.planHash === planned.planHash;
  if (current.length > 0 ? current.every(isSamePlan) : done.some(isSamePlan)) {
    return { outcome: 'unchanged', reroute: null };
  }

  const openActions = current.filter(isAction);
  if (openActions.length > 0 && !input.replaceExisting) {
    throw new GuideSaveError(
      409,
      'GUIDE_EXISTS',
      'You already have a saved ID route. Replace it with this one?'
    );
  }

  // Once the ID itself is done, an earlier trip has nothing to add to a new one.
  const finished = done.some(fact => fact.payload.guide.stepKey === 'state-id') ? [] : done;
  const finishedKeys = new Set(finished.map(fact => fact.payload.guide.stepKey));
  const skipped = new Set(
    planned.facts
      .filter(fact => isAction(fact) && finishedKeys.has(fact.payload.guide.stepKey))
      .map(fact => fact.id)
  );
  const added = planned.facts.filter(
    fact => !skipped.has(fact.id) && !referencedIds(fact.payload).some(id => skipped.has(id))
  );
  const replacementFor = (old: Fact) =>
    added.find(
      fact => isAction(fact) && fact.payload.guide.stepKey === old.payload.guide.stepKey
    );

  await refuseToDropLinkedSteps(
    tx,
    userId,
    openActions.filter(old => !replacementFor(old))
  );

  for (const fact of added) {
    const replaces = openActions.find(old => replacementFor(old) === fact);
    await tx.insert(factsTable).values({
      id: fact.id,
      userId,
      factType: fact.payload.key,
      factText: JSON.stringify(fact.payload),
      status: FactStatus.Confirmed,
      confirmedAt: now,
      confirmedBy: userId,
      supersedesFactId: replaces?.id,
      createdAt: now,
      updatedAt: now,
    });
    await recordProvenance(
      fact.id,
      'verified_rule',
      undefined,
      replaces?.id,
      tx,
      `${VIRGINIA_ID.version}#${fact.payload.guide.ruleId}`
    );
  }
  for (const old of current) {
    const replacement = isAction(old) ? replacementFor(old) : undefined;
    const [updated] = await tx
      .update(factsTable)
      .set({
        ...(replacement
          ? { status: FactStatus.Superseded, supersededByFactId: replacement.id }
          : { status: FactStatus.Expired, expiresAt: now }),
        version: sql`${factsTable.version} + 1`,
        updatedAt: now,
      })
      .where(
        and(
          eq(factsTable.id, old.id),
          eq(factsTable.userId, userId),
          eq(factsTable.status, FactStatus.Confirmed)
        )
      )
      .returning({ id: factsTable.id });
    if (!updated) {
      throw new GuideSaveError(409, 'CONCURRENT_MUTATION', 'Your route changed. Please try again.');
    }
  }
  await tx.insert(factEvents).values([
    ...added.map(fact => ({
      factId: fact.id,
      userId,
      actorId: userId,
      eventType: 'CONFIRM',
      metadata: { confirmationMethod: 'GUIDE_SAVE' },
    })),
    ...current.map(old => ({
      factId: old.id,
      userId,
      actorId: userId,
      eventType: isAction(old) && replacementFor(old) ? 'SUPERSEDE' : 'EXPIRE',
      reasonCode: 'GUIDE_REPLACED',
    })),
  ]);

  const after = await loadConfirmedFacts(userId, tx);
  const outcome = current.length > 0 ? 'replaced' : 'saved';
  const reroute = await recordReroute(
    tx,
    userId,
    outcome === 'replaced' ? RerouteReason.FACT_SUPERSEDED : RerouteReason.FACT_CONFIRMED,
    buildRoute(before),
    buildRoute(after),
    before,
    after
  );
  await recordAuditEvent(
    {
      userId,
      actorId: userId,
      eventType: outcome === 'replaced' ? 'GUIDE_REPLACED' : 'GUIDE_SAVED',
      resourceType: 'GUIDE',
      resourceId: 'va-id',
      correlationId: input.correlationId,
      metadata: { rulebookVersion: VIRGINIA_ID.version },
    },
    tx
  );
  return { outcome, reroute };
}

/** Removing a step that one of the person's own Facts points at would break their Route. */
async function refuseToDropLinkedSteps(tx: DatabaseExecutor, userId: string, dropped: Fact[]) {
  if (dropped.length === 0) return;
  const corrections = await loadCorrections(userId, tx);
  const linked = new Set(
    (await loadFactRows(userId, tx))
      .filter(row => row.status === FactStatus.Confirmed || row.status === FactStatus.Proposed)
      .flatMap(row => toDomainFact(row) ?? [])
      .filter(fact => !markerOf(fact))
      .flatMap(fact => referencedIds(followCorrections(fact.payload, corrections)))
  );
  const blocked = dropped.find(fact => linked.has(fact.id));
  if (blocked) {
    throw new GuideSaveError(
      409,
      'GUIDE_STEP_IN_USE',
      `The new route drops “${blocked.payload.value.title}”, but something you added depends on it. Remove that link in Facts, then save again.`
    );
  }
}
