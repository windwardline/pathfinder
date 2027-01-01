import { afterEach, describe, expect, it, vi } from 'vitest';
import { appointmentSaver } from '../src/lib/appointments';
import { api, type FactRecord } from '../src/lib/client-api';

const court = {
  id: 'old',
  status: 'CONFIRMED',
  payload: {
    key: 'OBLIGATION',
    value: {
      title: 'Court',
      status: 'ACTIVE',
      startAt: '2027-01-20T14:00:00.000Z',
      endAt: '2027-01-20T15:00:00.000Z',
      conflictActionIds: ['a'],
    },
  },
} as unknown as FactRecord;

const use = () => {
  vi.spyOn(api, 'getFacts').mockResolvedValue({ facts: [court] });
  const supersede = vi
    .spyOn(api, 'supersedeFact')
    .mockResolvedValue({ fact: { ...court, id: 'new' }, reroute: null });
  const confirm = vi.spyOn(api, 'confirmFact').mockResolvedValue({ fact: { ...court, id: 'new' }, reroute: null });
  return { supersede, confirm };
};

describe('changing an appointment from its card', () => {
  afterEach(() => vi.restoreAllMocks());

  it('replaces the Fact and confirms it in one step, keeping its length and links', async () => {
    const { supersede, confirm } = use();
    const id = await appointmentSaver('old')('Court, room 4', new Date('2027-01-21T16:00:00.000Z'));
    expect(id).toBe('new');
    expect(supersede).toHaveBeenCalledWith('old', {
      key: 'OBLIGATION',
      value: {
        title: 'Court, room 4',
        status: 'ACTIVE',
        startAt: '2027-01-21T16:00:00.000Z',
        endAt: '2027-01-21T17:00:00.000Z',
        conflictActionIds: ['a'],
      },
    });
    expect(confirm).toHaveBeenCalledWith('new');
  });

  it('saves nothing when nothing changed', async () => {
    const { supersede } = use();
    expect(await appointmentSaver('old')('Court', new Date('2027-01-20T14:00:30.000Z'))).toBe('old');
    expect(supersede).not.toHaveBeenCalled();
  });

  it('confirms the same replacement on a second try, and never makes another', async () => {
    const { supersede, confirm } = use();
    confirm.mockRejectedValueOnce(new Error('offline'));
    const save = appointmentSaver('old');
    const when = new Date('2027-01-22T14:00:00.000Z');
    await expect(save('Court', when)).rejects.toThrow('It was saved but not confirmed. Press Save again');
    expect(await save('Court', when)).toBe('new');
    expect(supersede).toHaveBeenCalledTimes(1);
    expect(confirm.mock.calls).toEqual([['new'], ['new']]);
  });

  it('keeps a correction made between the two tries', async () => {
    const { supersede, confirm } = use();
    confirm.mockRejectedValueOnce(new Error('offline'));
    const reject = vi.spyOn(api, 'rejectFact').mockResolvedValue({ fact: { ...court, id: 'new' } });
    const save = appointmentSaver('old');
    await expect(save('Court', new Date('2027-01-22T14:00:00.000Z'))).rejects.toThrow();
    await save('Court', new Date('2027-01-23T14:00:00.000Z'));
    expect(reject).toHaveBeenCalledWith('new');
    expect(supersede).toHaveBeenCalledTimes(2);
  });

  it('does the same for a new appointment', async () => {
    const { confirm } = use();
    const propose = vi.spyOn(api, 'proposeFact').mockResolvedValue({ fact: { ...court, id: 'new' } });
    confirm.mockRejectedValueOnce(new Error('offline'));
    const save = appointmentSaver();
    const when = new Date('2027-01-22T14:00:00.000Z');
    await expect(save('Court', when)).rejects.toThrow();
    expect(await save('Court', when)).toBe('new');
    expect(propose).toHaveBeenCalledTimes(1);
  });

  it('counts a confirmation whose answer was lost', async () => {
    const { confirm } = use();
    confirm.mockRejectedValueOnce(new Error('offline'));
    vi.spyOn(api, 'getFacts')
      .mockResolvedValueOnce({ facts: [court] })
      .mockResolvedValueOnce({ facts: [{ ...court, id: 'new' }] });
    expect(await appointmentSaver('old')('Court', new Date('2027-01-22T14:00:00.000Z'))).toBe('new');
  });
});
