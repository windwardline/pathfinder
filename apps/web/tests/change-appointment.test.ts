import { afterEach, describe, expect, it, vi } from 'vitest';
import { changeAppointment } from '../src/lib/appointments';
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
    const id = await changeAppointment('old', 'Court, room 4', new Date('2027-01-21T16:00:00.000Z'));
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
    expect(await changeAppointment('old', 'Court', new Date('2027-01-20T14:00:30.000Z'))).toBe('old');
    expect(supersede).not.toHaveBeenCalled();
  });

  it('says where a change went when it could not be confirmed', async () => {
    use().confirm.mockRejectedValue(new Error('offline'));
    await expect(changeAppointment('old', 'Court', new Date('2027-01-22T14:00:00.000Z'))).rejects.toThrow(
      'It was saved but not confirmed. Open Facts to confirm it.'
    );
  });
});
