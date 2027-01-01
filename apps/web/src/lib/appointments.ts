import { api } from './client-api';
import { buildFactCorrectionPayload } from './fact-presentation';
import { toLocalInput } from './local-time';

const UNCONFIRMED = 'It was saved but not confirmed. Open Facts to confirm it.';

async function confirm(factId: string): Promise<string> {
  try {
    await api.confirmFact(factId);
  } catch {
    throw new Error(UNCONFIRMED);
  }
  return factId;
}

/** The person typed it and pressed Save, which is the confirmation. Returns the new Fact's id. */
export async function addAppointment(title: string, when: Date): Promise<string> {
  const { fact } = await api.proposeFact({
    key: 'OBLIGATION',
    value: { title, status: 'ACTIVE', startAt: when.toISOString() },
  });
  return confirm(fact.id);
}

/** Replaces an appointment and keeps everything else it carries. Returns the id it has now. */
export async function changeAppointment(factId: string, title: string, when: Date): Promise<string> {
  const { facts } = await api.getFacts();
  const payload = facts.find(fact => fact.id === factId)?.payload;
  if (!payload?.value.startAt) throw new Error('This appointment could not be found. Reload the page.');
  // The form holds minutes, so an untouched time keeps its stored seconds.
  const moved = toLocalInput(payload.value.startAt) !== toLocalInput(when.toISOString());
  if (!moved && payload.value.title === title) return factId;
  const { fact } = await api.supersedeFact(
    factId,
    buildFactCorrectionPayload(payload, title, '', undefined, moved ? when.toISOString() : undefined)
  );
  return confirm(fact.id);
}
