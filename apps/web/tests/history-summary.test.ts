import { describe, expect, it } from 'vitest';
import type { RouteDifference } from '../src/lib/client-api';
import { describeHistory } from '../src/lib/history-summary';
import { formatLocalDateTime } from '../src/lib/local-time';

const ref = (title: string, ...reasonCodes: string[]) => ({ actionId: title, title, reasonCodes });
const entry = (triggerReason: string, changes: Partial<RouteDifference>) =>
  describeHistory({
    triggerReason,
    difference: {
      focusActionChanged: false, added: [], removed: [], newlyAvailable: [], newlyBlocked: [],
      completed: [], moved: [], deadlineChanges: [], obligationChanges: [], constraintChanges: [],
      isMeaningful: true, ...changes,
    },
  });

describe('what Route History says', () => {
  it('names the finished step and what came next, and keeps the rest to one side', () => {
    const text = entry('ACTION_COMPLETED', {
      completed: [ref('Get a state ID')],
      focusActionChanged: true,
      newFocus: ref('Start the job'),
      newlyAvailable: [ref('Start the job'), ref('Open an account')],
      moved: [
        { ...ref('Call the clinic'), fromRank: 5, toRank: 4 },
        { ...ref('Get a birth certificate', 'ALREADY_COMPLETED'), fromRank: 6, toRank: 5 },
      ],
    });
    expect(text.headline).toBe('Done: Get a state ID');
    expect(text.next).toBe('Start the job');
    expect(text.rest).toEqual([
      { label: 'Now ready', text: 'Open an account' },
      { label: 'Moved up', text: 'Call the clinic' },
    ]);
  });

  it('shortens a long list of new steps and gives the whole list with the rest', () => {
    const steps = ['A', 'B', 'C', 'D'].map(title => ref(title));
    const text = entry('FACT_CONFIRMED', { added: steps, newlyAvailable: [steps[0]], newlyBlocked: [steps[1]] });
    expect(text.headline).toBe('Added: A, B, and 2 more');
    expect(text.rest).toEqual([{ label: 'Added', text: 'A, B, C, D' }]);
  });

  it('says what an appointment, a due date, or a lost ride did', () => {
    const when = '2027-01-20T14:00:00.000Z';
    expect(entry('FACT_CONFIRMED', { appointmentChanges: [{ title: 'Court', newStart: when }] }).headline).toBe(
      `Court: Added for ${formatLocalDateTime(when, { weekday: true })}`
    );
    expect(
      entry('FACT_CONFIRMED', { deadlineChanges: [{ ...ref('Send the form'), newDeadline: when }] }).headline
    ).toBe(`Due date for Send the form: ${formatLocalDateTime(when)}`);
    expect(entry('FACT_CONFIRMED', { newlyBlocked: [ref('Start the job')] }).headline).toBe(
      'Now waiting: Start the job'
    );
    // This step was waiting before, so it is not news that it waits.
    expect(
      entry('FACT_CONFIRMED', {
        blockerChanges: [{ ...ref('Start the job'), previousBlockedBy: ['Get an ID'], newBlockedBy: ['Find a ride'] }],
      }).headline
    ).toBe('Still waiting: Start the job (for Find a ride)');
  });

  it('always shows every kind of change somewhere', () => {
    const text = entry('FACT_CONFIRMED', {
      added: [ref('Added one')],
      removed: [ref('Removed one')],
      blockerChanges: [{ ...ref('Blocked one'), previousBlockedBy: [], newBlockedBy: ['Something'] }],
      obligationChanges: [{ ...ref('Obliged one'), wasMandatory: false, isMandatory: true }],
      constraintChanges: [{ ...ref('Limited one'), addedConstraintIds: ['x'], removedConstraintIds: [] }],
    });
    const all = JSON.stringify(text);
    for (const name of ['Added', 'Removed', 'Blocked', 'Obliged', 'Limited']) {
      expect(all).toContain(`${name} one`);
    }
  });

  it('falls back to the kind of event', () => {
    expect(entry('FACT_EXPIRED', {}).headline).toBe('A Fact is no longer current');
    expect(describeHistory({ triggerReason: 'ACTION_COMPLETED', difference: null }).headline).toBe(
      'A step was finished'
    );
  });
});
