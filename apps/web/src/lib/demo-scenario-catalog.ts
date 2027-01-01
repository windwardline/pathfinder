/** Who each made-up person is, in words for the reader. The SD ids match `demo-scenarios.ts`. */
export const DEMONSTRATION_SCENARIO_CATALOG = [
  { id: 'SD-001', title: 'Has a job offer and no ID', about: 'They need a state ID before they can start work, apply for housing, or open a bank account. Finish the first step and see what opens.' },
  { id: 'SD-002', title: 'Just got their state ID', about: 'The job, housing, and the bank account are all open now.' },
  { id: 'SD-003', title: 'Lost their ride to work', about: 'Open Facts and confirm the lost ride. The Route puts finding another one first.' },
  { id: 'SD-004', title: 'Was turned down for housing', about: 'Open Facts and confirm the denial. The new application then waits for the review.' },
  { id: 'SD-005', title: 'Has a check-in during a work shift', about: 'Open Facts and confirm the check-in. Next week’s hours then wait until the clash is sorted out.' },
  { id: 'SD-006', title: 'Has paperwork due in two days', about: 'Open Facts and confirm the due date. The paperwork moves to the top.' },
  { id: 'SD-007', title: 'Is about to get their state ID', about: 'Mark the ID done and see what comes next.' },
  { id: 'SD-008', title: 'Has a fact to check', about: 'A transit pass waits on the Facts page. The Route stays the same until it is confirmed.' },
  { id: 'SD-009', title: 'Wants a transit pass', about: 'Open Facts and confirm the transit pass. The Route adds it.' },
  { id: 'SD-010', title: 'Has finished every step', about: 'See what a finished Route looks like.' },
] as const;

export type DemonstrationScenarioId =
  (typeof DEMONSTRATION_SCENARIO_CATALOG)[number]['id'];

/** The short list on a blank Today. The Account page has everyone. */
export const FIRST_PEOPLE = DEMONSTRATION_SCENARIO_CATALOG.filter(({ id }) =>
  ['SD-001', 'SD-003', 'SD-004', 'SD-006'].includes(id)
);
