import { and, eq } from 'drizzle-orm';
import { db, facts, graphVersions, provenance, rerouteEvents, routingSnapshots } from '@pathfinder/core';
import type { DatabaseExecutor } from './route-service';

/** Whether a made-up person's Route is loaded. */
export async function isDemonstration(userId: string): Promise<boolean> {
  const [seeded] = await db
    .select({ id: provenance.id })
    .from(provenance)
    .where(and(eq(provenance.userId, userId), eq(provenance.source, 'seed_demonstration')))
    .limit(1);
  return seeded !== undefined;
}

/** Removes every Fact, Route Version and Reroute the user has. */
export async function clearRouteData(tx: DatabaseExecutor, userId: string) {
  await tx.delete(rerouteEvents).where(eq(rerouteEvents.userId, userId));
  await tx.delete(routingSnapshots).where(eq(routingSnapshots.userId, userId));
  await tx.delete(graphVersions).where(eq(graphVersions.userId, userId));
  await tx.delete(facts).where(eq(facts.userId, userId));
}
