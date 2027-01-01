import { api } from './client-api';
import { buildFactCorrectionPayload } from './fact-presentation';
import { toLocalInput } from './local-time';
import { confirmSaved } from './save-fact';

const UNCONFIRMED =
  'It was saved but not confirmed. Press Save again, or confirm it on the Facts page.';

/**
 * Saves one form's appointment: a new one, or a change to `factId`. The person typed
 * it and pressed Save, which is the confirmation. A second press after a half-finished
 * save confirms the same Fact, so it never leaves two. Returns the id it has now.
 */
export function appointmentSaver(factId?: string) {
  let waiting: { id: string; title: string; at: number } | undefined;
  return async (title: string, when: Date): Promise<string> => {
    if (waiting && (waiting.title !== title || waiting.at !== when.getTime())) {
      await api.rejectFact(waiting.id);
      waiting = undefined;
    }
    if (!waiting) {
      const id = factId ? await replace(factId, title, when) : await propose(title, when);
      if (id === factId) return id;
      waiting = { id, title, at: when.getTime() };
    }
    await confirmSaved(waiting.id, UNCONFIRMED);
    return waiting.id;
  };
}

async function propose(title: string, when: Date): Promise<string> {
  const { fact } = await api.proposeFact({
    key: 'OBLIGATION',
    value: { title, status: 'ACTIVE', startAt: when.toISOString() },
  });
  return fact.id;
}

/** Keeps everything else the appointment carries. Returns the same id when nothing changed. */
async function replace(factId: string, title: string, when: Date): Promise<string> {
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
  return fact.id;
}
