import { api, type FactPayload, type RerouteRecord } from './client-api';

/** The Fact is stored as Proposed. Saving it again would add a second one. */
export class NotConfirmed extends Error {}

/**
 * Confirms a Fact the person just typed and saved. Saving is their confirmation, so they
 * are not asked twice. Facts that AI finds in a document never come through here.
 */
export async function confirmSaved(factId: string, unconfirmed: string): Promise<RerouteRecord | null> {
  try {
    return (await api.confirmFact(factId)).reroute;
  } catch {
    // The answer can be lost after the server did the work.
    const status = await api
      .getFacts()
      .then(({ facts }) => facts.find(fact => fact.id === factId)?.status)
      .catch(() => undefined);
    if (status !== 'CONFIRMED') throw new NotConfirmed(unconfirmed);
    return null;
  }
}

const BELOW = 'It was saved but not confirmed. Confirm it below.';

export async function saveFact(payload: FactPayload): Promise<RerouteRecord | null> {
  const { fact } = await api.proposeFact(payload);
  return confirmSaved(fact.id, BELOW);
}

export async function saveFactChange(factId: string, payload: FactPayload): Promise<RerouteRecord | null> {
  const { fact } = await api.supersedeFact(factId, payload);
  return confirmSaved(fact.id, BELOW);
}
