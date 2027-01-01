import { describe, expect, it } from 'vitest';
import type { RouteDifference } from '../src/lib/client-api';
import { formatLocalDateTime } from '../src/lib/local-time';
import { summarizeReroute } from '../src/lib/reroute-summary';

const ref = (title: string) => ({ actionId: title, title, reasonCodes: [] });
const difference = (changes: Partial<RouteDifference>): RouteDifference => ({
  focusActionChanged: false, added: [], removed: [], newlyAvailable: [], newlyBlocked: [],
  completed: [], moved: [], deadlineChanges: [], obligationChanges: [], constraintChanges: [],
  isMeaningful: true, ...changes,
});
const summary = (reason: string, changes: Partial<RouteDifference>) =>
  summarizeReroute({ eventId: 'e', reason, difference: difference(changes) });

describe('what a changed Route says', () => {
  it('after a finished step, names it and the next one, and leaves out the renumbering', () => {
    expect(
      summary('ACTION_COMPLETED', {
        completed: [ref('Get your birth certificate')],
        focusActionChanged: true,
        newFocus: ref('Find a paper'),
        newlyAvailable: [ref('Find a paper'), ref('Open an account')],
        moved: [{ ...ref('Apply for your state ID'), fromRank: 3, toRank: 2 }],
        blockerChanges: [
          { ...ref('Apply for your state ID'), previousBlockedBy: ['A', 'B'], newBlockedBy: ['B'] },
        ],
      })
    ).toEqual({
      title: 'Done: Get your birth certificate',
      rows: [
        { label: 'Next', text: 'Find a paper' },
        { label: 'You can also do', text: 'Open an account', tone: 'spruce' },
      ],
    });
  });

  it('still says when a step waits on something new', () => {
    expect(
      summary('FACT_CONFIRMED', {
        blockerChanges: [{ ...ref('Start the job'), previousBlockedBy: ['A'], newBlockedBy: ['A', 'B'] }],
      }).rows
    ).toEqual([{ label: 'Now waiting on', text: 'Start the job waits for A and B', tone: 'amber' }]);
  });

  it('says a corrected step was renamed, or that it was updated when its title stayed', () => {
    const fixed = { ...ref('Apply for a pass'), previousTitle: 'Aply for a pass' };
    expect(summary('FACT_CONFIRMED', { corrected: [fixed] }).rows).toEqual([
      { label: 'Renamed', text: 'Aply for a pass is now Apply for a pass' },
    ]);
    expect(summary('FACT_CONFIRMED', { corrected: [ref('Apply for a pass')] }).rows).toEqual([
      { label: 'Updated', text: 'Apply for a pass' },
    ]);
  });

  it('names what moved up when a date changes the order', () => {
    expect(
      summary('FACT_CONFIRMED', {
        moved: [
          { ...ref('Submit paperwork'), fromRank: 3, toRank: 1 },
          { ...ref('Attend orientation'), fromRank: 1, toRank: 2 },
        ],
      }).rows
    ).toEqual([{ label: 'Moved up', text: 'Submit paperwork' }]);
  });

  const jan20 = '2027-01-20T14:00:00.000Z';
  const jan3 = '2027-01-03T14:00:00.000Z';
  const day = (iso: string) => formatLocalDateTime(iso, { weekday: true });

  it('says which appointment moved, from when to when', () => {
    expect(
      summary('FACT_SUPERSEDED', {
        appointmentChanges: [{ title: 'Court', previousStart: jan20, newStart: jan3 }],
      })
    ).toEqual({
      title: 'Your appointment changed',
      rows: [{ label: 'Court', text: `Moved from ${day(jan20)} to ${day(jan3)}` }],
    });
  });

  it('says when an appointment was added, renamed or taken off', () => {
    const only = (change: object) =>
      summary('FACT_CONFIRMED', { appointmentChanges: [{ title: 'Court', ...change }] }).rows[0].text;
    expect(only({ newStart: jan3 })).toBe(`Added for ${day(jan3)}`);
    expect(only({ previousStart: jan3 })).toBe('Taken off');
    expect(only({ previousTitle: 'Cort', previousStart: jan3, newStart: jan3 })).toBe('Was called Cort');
  });

  it('gives the new due date, not only the step it belongs to', () => {
    const rows = (change: object) =>
      summary('FACT_CONFIRMED', { deadlineChanges: [{ ...ref('Send the form'), ...change }] }).rows;
    expect(rows({ newDeadline: jan3 })[0].text).toBe(`Send the form: ${formatLocalDateTime(jan3)}`);
    expect(rows({ previousDeadline: jan3 })[0].text).toBe('Send the form: none now');
  });
});
