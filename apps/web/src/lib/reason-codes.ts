/** Plain words for the Route Engine's reason codes. A test holds the two lists together. */
export const REASON_TEXT: Record<string, string> = {
  CRITICAL_DEADLINE: 'Its due date is urgent.',
  MANDATORY_OBLIGATION: 'An appointment you must keep depends on it.',
  OFFICE_TIME_LIMIT: 'An office can stop or refuse your help if it is late.',
  HARD_PREREQUISITE: 'Another step cannot start until it is done.',
  HIGH_UNLOCK_VALUE: 'It opens two or more steps.',
  BLOCKER_REMOVAL: 'It clears something in your way.',
  USER_PRIORITY: 'It serves a goal you set.',
  CONFLICT_AVOIDANCE: 'It avoids a clash with something else.',
  LOWER_EFFORT: 'The effort it takes was counted.',
  ONLY_ELIGIBLE_ACTION: 'It is the only step you can do now.',
  STABLE_TIE_BREAK: 'You could do other steps now too. This one was added first.',
  BLOCKED_BY_CONSTRAINT: 'Something you confirmed is in the way.',
  BLOCKED_BY_DEPENDENCY: 'Another step has to be done first.',
  ALREADY_COMPLETED: 'You marked it done.',
};

export const reasonsFor = (codes: string[]): string[] =>
  codes.flatMap(code => REASON_TEXT[code] ?? []);
