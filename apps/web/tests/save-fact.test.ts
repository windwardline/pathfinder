import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, type FactPayload, type FactRecord } from '../src/lib/client-api';
import { NotConfirmed, saveFact, saveFactChange } from '../src/lib/save-fact';

const payload: FactPayload = { key: 'ACTION', value: { title: 'Call the clinic', description: '', status: 'OPEN' } };
const fact = { id: 'new', status: 'PROPOSED', payload } as unknown as FactRecord;
const reroute = { id: 'r' } as never;

describe('saving a Fact a person typed', () => {
  afterEach(() => vi.restoreAllMocks());

  it('proposes it and confirms it, and returns what changed', async () => {
    vi.spyOn(api, 'proposeFact').mockResolvedValue({ fact });
    const confirm = vi.spyOn(api, 'confirmFact').mockResolvedValue({ fact, reroute });
    expect(await saveFact(payload)).toBe(reroute);
    expect(confirm).toHaveBeenCalledWith('new');
  });

  it('does the same for a change', async () => {
    const replace = vi.spyOn(api, 'supersedeFact').mockResolvedValue({ fact, reroute: null });
    vi.spyOn(api, 'confirmFact').mockResolvedValue({ fact, reroute: null });
    expect(await saveFactChange('old', payload)).toBeNull();
    expect(replace).toHaveBeenCalledWith('old', payload);
  });

  it('says where it went when the confirmation fails', async () => {
    vi.spyOn(api, 'proposeFact').mockResolvedValue({ fact });
    vi.spyOn(api, 'confirmFact').mockRejectedValue(new Error('offline'));
    vi.spyOn(api, 'getFacts').mockResolvedValue({ facts: [fact] });
    const failed = await saveFact(payload).catch((e: unknown) => e);
    // The page clears its form on this error, so a second press cannot add it twice.
    expect(failed).toBeInstanceOf(NotConfirmed);
    expect((failed as Error).message).toBe('It was saved but not confirmed. Confirm it below.');
  });

  it('keeps the form when nothing was saved', async () => {
    vi.spyOn(api, 'proposeFact').mockRejectedValue(new Error('offline'));
    const failed = await saveFact(payload).catch((e: unknown) => e);
    expect(failed).not.toBeInstanceOf(NotConfirmed);
  });

  it('counts a confirmation whose answer was lost', async () => {
    vi.spyOn(api, 'proposeFact').mockResolvedValue({ fact });
    vi.spyOn(api, 'confirmFact').mockRejectedValue(new Error('offline'));
    vi.spyOn(api, 'getFacts').mockResolvedValue({ facts: [{ ...fact, status: 'CONFIRMED' }] });
    expect(await saveFact(payload)).toBeNull();
  });
});
