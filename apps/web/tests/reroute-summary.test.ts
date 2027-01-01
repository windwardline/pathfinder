import { describe, expect, it } from 'vitest';
import type { RouteDifference } from '../src/lib/client-api';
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
    ).toEqual([{ label: 'Now waiting on', text: 'Start the job: A, B', tone: 'amber' }]);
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
});
