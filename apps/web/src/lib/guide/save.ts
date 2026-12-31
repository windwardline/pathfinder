import {
  FactStatus,
  RerouteReason,
  VIRGINIA_ID,
  factEvents,
  facts as factsTable,
  type Fact,
  type GuideAnswers,
  type GuideId,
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
import { GUIDES } from './guides';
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

export interface SaveInput<Answers> {
  userId: string;
  answers: Answers;
  replaceExisting: boolean;
  correlationId: string;
}

/** Works the ID route out again from the answers and saves it. */
export async function saveGuideRoute(
  tx: DatabaseExecutor,
  input: SaveInput<GuideAnswers>
): Promise<GuideSave> {
  const now = new Date();
  const planned = planFor(input.answers, virginiaToday(now), {
    now,
    newId: () => crypto.randomUUID(),
  });
  return savePlannedRoute(tx, {
    ...input,
    guide: 'va-id',
    rulebookVersion: VIRGINIA_ID.version,
    planned: 'kind' in planned ? null : planned,
    now,
  });
}

/**
 * Makes this the account's one current route from its guide. Routes from other
 * guides are left alone. The steps are always worked out on the server, never
 * taken from the request. Every step the person was shown is saved, even one they
 * finished before: their answers say what they hold now. Finished steps stay
 * finished beside it, and Facts the person added are never changed.
 */
export async function savePlannedRoute(
  tx: DatabaseExecutor,
  input: Omit<SaveInput<unknown>, 'answers'> & {
    guide: GuideId;
    rulebookVersion: string;
    /** Null when the answers lead to no route. */
    planned: { facts: Fact[]; planHash: string } | null;
    now: Date;
  }
): Promise<GuideSave> {
  const { userId, guide, planned, now } = input;
  if (!planned) {
    throw new GuideSaveError(422, 'NO_ROUTE', 'These answers do not lead to a route we can save.');
  }

  // Two tabs saving at once take turns.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
  const before = await loadConfirmedFacts(userId, tx);
  const saved = before.filter(fact => markerOf(fact)?.guide === guide);
  const current = saved.filter(fact => !isDone(fact));
  const same = saved.filter(fact => markerOf(fact)?.planHash === planned.planHash);
  // A plan someone took a step off is no longer the same plan.
  const whole = planned.facts.every(wanted =>
    same.some(
      fact =>
        fact.payload.key === wanted.payload.key &&
        fact.payload.guide.ruleId === wanted.payload.guide.ruleId
    )
  );
  if (whole && current.every(fact => same.includes(fact))) {
    return { outcome: 'unchanged', reroute: null };
  }

  const openActions = current.filter(isAction);
  if (openActions.length > 0 && !input.replaceExisting) {
    throw new GuideSaveError(
      409,
      'GUIDE_EXISTS',
      `You already have a saved ${GUIDES[guide].noun} route. Replace it with this one?`
    );
  }

  const added = planned.facts;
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
      `${input.rulebookVersion}#${fact.payload.guide.ruleId}`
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
      resourceId: guide,
      correlationId: input.correlationId,
      metadata: { rulebookVersion: input.rulebookVersion },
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
