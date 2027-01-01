import { describe, it, expect } from 'vitest';
import {
  RouteEngine,
  RoutingSnapshot,
  GraphVersion,
  Fact,
  FactStatus,
  RouteStepStatus,
  RouteStatus,
  computeRouteDifference,
  FactLifecycle,
  appointmentChanges,
  correctedActions,
} from '../src/index';

function actionFact(
  id: string,
  title: string,
  status: 'OPEN' | 'COMPLETED' = 'OPEN',
  description = 'desc',
  routing?: {
    criticalDeadline?: boolean;
    deadline?: string;
    mandatoryObligation?: boolean;
    blockerReduction?: number;
    goalAlignment?: number;
    userPriority?: number;
    conflictAvoidance?: number;
    effortCost?: number;
    officeTimeLimit?: boolean;
  }
): Fact {
  return {
    id,
    payload: { key: 'ACTION', value: { title, description, status, routing } },
    status: FactStatus.Confirmed,
    provenance: { source: 'test_fixture' },
  } as Fact;
}

function dependencyFact(id: string, sourceId: string, targetId: string, type: 'BLOCKS' | 'REQUIRES' = 'BLOCKS'): Fact {
  return {
    id,
    payload: { key: 'DEPENDENCY', value: { sourceId, targetId, type } },
    status: FactStatus.Confirmed,
    provenance: { source: 'test_fixture' },
  } as Fact;
}

function domainFact(id: string, key: string, value: unknown): Fact {
  return {
    id,
    payload: { key, value },
    status: FactStatus.Confirmed,
    provenance: { source: 'test_fixture' },
  } as Fact;
}

function buildRoute(facts: Fact[], graphId = 'g', snapshotId = 's') {
  const graph = new GraphVersion(graphId, facts);
  const snapshot = new RoutingSnapshot(snapshotId, graph, facts);
  return RouteEngine.generateRoute(snapshot);
}

describe('RouteEngine - Golden Fixtures', () => {
  // GF-001: Initial Route generation — deterministic Route creation.
  // Seed mirrors the canonical demo scenario: birth certificate already completed,
  // state ID unlocks employment onboarding and the housing application.
  const gf001Facts = () => [
    actionFact('f-birth', 'Request your birth certificate', 'COMPLETED'),
    actionFact('f-id', 'Obtain a state identification card'),
    actionFact('f-onboard', 'Complete employment onboarding'),
    actionFact('f-housing', 'Submit the housing application'),
    actionFact('f-supervision', 'Schedule your supervision check-in'),
    dependencyFact('d1', 'f-birth', 'f-id'),
    dependencyFact('d2', 'f-id', 'f-onboard'),
    dependencyFact('d3', 'f-id', 'f-housing'),
  ];

  it('GF-001: generates the initial Route with correct Focus Action and states', () => {
    const route = buildRoute(gf001Facts());

    expect(route.status).toBe(RouteStatus.ACTIVE);
    expect(route.focusActionId).toBe('f-id');

    const focus = route.steps.find(s => s.actionId === 'f-id')!;
    expect(focus.status).toBe(RouteStepStatus.FOCUS);
    expect(focus.title).toBe('Obtain a state identification card');
    expect(focus.reasonCodes).toContain('HARD_PREREQUISITE');
    expect(focus.reasonCodes).toContain('HIGH_UNLOCK_VALUE');
    expect(focus.provenance).toEqual([{ source: 'test_fixture' }]);
    expect(focus.unlocks).toEqual(
      expect.arrayContaining(['Complete employment onboarding', 'Submit the housing application'])
    );
    // Canonical copy: a leading "Complete" in the downstream title is not doubled.
    expect(focus.explanation).toBe(
      'This comes next because it is required before you can complete employment onboarding.'
    );

    const supervision = route.steps.find(s => s.actionId === 'f-supervision')!;
    expect(supervision.status).toBe(RouteStepStatus.UPCOMING);

    // Nothing waits on this one, which is why it sits below the one that unlocks others.
    expect(supervision.explanation).toBe('You can do this now. No other step is waiting for it.');

    const onboarding = route.steps.find(s => s.actionId === 'f-onboard')!;
    expect(onboarding.status).toBe(RouteStepStatus.BLOCKED);
    expect(onboarding.reasonCodes).toContain('BLOCKED_BY_DEPENDENCY');
    expect(onboarding.blockedBy).toEqual(['Obtain a state identification card']);
    expect(onboarding.explanation).toBe(
      'You can do this after “Obtain a state identification card.”'
    );

    const completed = route.steps.find(s => s.actionId === 'f-birth')!;
    expect(completed.status).toBe(RouteStepStatus.COMPLETED);
    expect(completed.reasonCodes).toContain('ALREADY_COMPLETED');

    // Ranks are a contiguous 1..n sequence with incomplete steps ranked before completed ones.
    expect(route.steps.map(s => s.rank)).toEqual([1, 2, 3, 4, 5]);
    expect(route.steps[route.steps.length - 1].actionId).toBe('f-birth');
  });

  it('ends the sentence once when a title brings its own punctuation', () => {
    const why = (title: string) =>
      buildRoute([
        actionFact('a', 'First'),
        actionFact('b', title),
        dependencyFact('d', 'a', 'b'),
      ]).steps[0].explanation;
    expect(why('Complete the intake form.')).toBe(
      'This comes next because it is required before you can complete the intake form.'
    );
    expect(why('Call the clinic.')).toBe(
      'This comes next because it is required before “Call the clinic.”'
    );
  });

  it('names a step by its title, so the sentence never runs two verbs together', () => {
    const route = buildRoute([
      actionFact('id', 'Obtain a state ID'),
      actionFact('lease', 'Find your lease'),
      actionFact('bank', 'Open a checking account'),
      dependencyFact('d1', 'id', 'bank'),
      dependencyFact('d2', 'lease', 'bank'),
    ]);
    const why = (id: string) => route.steps.find(step => step.actionId === id)!.explanation;
    expect(why('id')).toBe('You can do this now. It is required before “Open a checking account.”');
    expect(why('bank')).toBe('You can do this after “Find your lease” and “Obtain a state ID.”');
  });

  it('says what put the first of several ready steps first', () => {
    const ready = (
      id: string,
      title: string,
      minute: number,
      routing?: Parameters<typeof actionFact>[4]
    ): Fact => ({ ...actionFact(id, title, 'OPEN', '', routing), createdAt: new Date(minute * 60_000) });
    const why = (...facts: Fact[]) => buildRoute(facts).steps[0].explanation;

    expect(why(ready('a', 'Call the clinic', 2), ready('b', 'Open an account', 1))).toBe(
      'Several steps are ready. This one was added first.'
    );
    expect(why(ready('a', 'Call the clinic', 1), ready('b', 'Open an account', 1))).toBe(
      'Several steps are ready. You can do them in any order.'
    );
    expect(
      why(ready('a', 'Call the clinic', 1, { effortCost: 5 }), ready('b', 'Open an account', 2, { effortCost: 1 }))
    ).toBe('This comes next because it takes less effort than the other steps that are ready.');
    expect(
      why(ready('a', 'Call the clinic', 1), ready('b', 'Open an account', 2, { goalAlignment: 50 }))
    ).toBe('This comes next because of a goal you set.');
    // Both serve the goal equally, so the goal did not decide it.
    expect(
      why(ready('a', 'Call the clinic', 1, { goalAlignment: 50 }), ready('b', 'Open an account', 2, { goalAlignment: 50 }))
    ).toBe('Several steps are ready. This one was added first.');
  });

  it('puts a step an office has a time limit on ahead of one that only opens more steps', () => {
    const facts = [
      actionFact('papers', 'Send the papers they ask for', 'OPEN', '', { officeTimeLimit: true }),
      actionFact('certificate', 'Get your birth certificate', 'OPEN', '', { blockerReduction: 1 }),
      actionFact('id', 'Apply for your state ID'),
      dependencyFact('d1', 'certificate', 'id'),
    ];
    const [first] = buildRoute(facts).steps;
    expect(first.actionId).toBe('papers');
    expect(first.reasonCodes).toContain('OFFICE_TIME_LIMIT');
    expect(first.explanation).toBe(
      'This comes next because the office can stop or refuse your help if it is late.'
    );
    // A date on record still wins.
    const dated = [...facts, actionFact('court', 'Go to court', 'OPEN', '', { deadline: '2027-01-05T15:00:00.000Z' })];
    expect(buildRoute(dated).steps[0].actionId).toBe('court');
  });

  it('reads corrections from the Fact each replacement came from', () => {
    const old = actionFact('old', 'Aply for a pass');
    const fixed = {
      ...actionFact('new', 'Apply for a pass'),
      provenanceHistory: [{ source: 'user_entry' as const, derivedFromFactId: 'old' }],
    };
    expect(correctedActions([old], [fixed])).toEqual(new Map([['old', 'new']]));
    expect(correctedActions([old], [actionFact('new', 'Apply for a pass')]).size).toBe(0);
  });

  it('keeps a correction that leaves the title alone, so the new step is published', () => {
    const before = buildRoute([actionFact('old', 'Call the clinic')]);
    const after = buildRoute([actionFact('new', 'Call the clinic', 'OPEN', 'Ask for Ana')]);
    const difference = computeRouteDifference(before, after, [], new Map([['old', 'new']]));
    expect(difference.focusActionChanged).toBe(false);
    expect(difference.corrected).toEqual([expect.objectContaining({ actionId: 'new' })]);
    expect(difference.corrected[0]).not.toHaveProperty('previousTitle');
    expect(difference.isMeaningful).toBe(true);
  });

  it('does not say a waiting step waits on something new when its prerequisite was renamed', () => {
    const link = (id: string) => dependencyFact('d', id, 'last');
    const last = actionFact('last', 'Get the pass');
    const before = buildRoute([actionFact('old', 'Aply'), last, link('old')]);
    const after = buildRoute([actionFact('new', 'Apply'), last, link('new')]);
    expect(computeRouteDifference(before, after, [], new Map([['old', 'new']])).blockerChanges).toEqual([]);
  });

  it('follows a step that was corrected instead of calling it removed and added', () => {
    const before = buildRoute([actionFact('old', 'Aply for a pass'), actionFact('other', 'Call the clinic')]);
    const after = buildRoute([actionFact('new', 'Apply for a pass'), actionFact('other', 'Call the clinic')]);
    const difference = computeRouteDifference(before, after, [], new Map([['old', 'new']]));
    expect([difference.added, difference.removed, difference.newlyAvailable, difference.newlyBlocked]).toEqual([[], [], [], []]);
    expect(difference.corrected).toEqual([
      expect.objectContaining({ actionId: 'new', title: 'Apply for a pass', previousTitle: 'Aply for a pass' }),
    ]);
    expect(difference.isMeaningful).toBe(true);
  });

  it('does not take a step with no stated effort for an easy one', () => {
    const [first] = buildRoute([
      { ...actionFact('unknown', 'Apply for a transit pass'), createdAt: new Date(1) },
      { ...actionFact('easy', 'Call the manager', 'OPEN', '', { effortCost: 1 }), createdAt: new Date(2) },
    ]).steps;
    expect(first.actionId).toBe('easy');
    // Nobody compared the efforts, and this step was added second.
    expect(first.explanation).toBe('Several steps are ready. You can do them in any order.');
  });

  it('gives the factor that decided, for every factor and with the earlier ones equal', () => {
    const factors = [
      ['blockerReduction', 1, 'Several steps are ready. This one is best done first.'],
      ['goalAlignment', 1, 'This comes next because of a goal you set.'],
      ['userPriority', 1, 'This comes next because of a goal you set.'],
      ['conflictAvoidance', 1, 'This comes next because it clears up a clash with an appointment.'],
      ['effortCost', -1, 'This comes next because it takes less effort than the other steps that are ready.'],
    ] as const;
    factors.forEach(([factor, better, reason], index) => {
      const equal = Object.fromEntries(factors.slice(0, index).map(([earlier]) => [earlier, 3]));
      // Every later factor favours the other step, so only the order of `compare` can explain the winner.
      const later = Object.fromEntries(factors.slice(index + 1).map(([name, sign]) => [name, 3 + sign]));
      const [first] = buildRoute([
        { ...actionFact('other', 'A', 'OPEN', '', { ...equal, ...later, [factor]: 3 }), createdAt: new Date(1) },
        { ...actionFact('winner', 'B', 'OPEN', '', { ...equal, [factor]: 3 + better }), createdAt: new Date(2) },
      ]).steps;
      expect([first.actionId, first.explanation], factor).toEqual(['winner', reason]);
    });
  });

  it('GF-001 metamorphic: reordering input facts produces an identical Route', () => {
    const a = buildRoute(gf001Facts());
    const b = buildRoute([...gf001Facts()].reverse());
    expect(b.steps.map(s => [s.actionId, s.status, s.rank])).toEqual(
      a.steps.map(s => [s.actionId, s.status, s.rank])
    );
    expect(b.focusActionId).toBe(a.focusActionId);
  });

  it('ADR-002: Focus Action does not depend on the IDs or titles of completed actions', () => {
    const variantA = [
      actionFact('f-b', 'b-review'),
      actionFact('f-z', 'z-setup', 'COMPLETED'),
      actionFact('f-a', 'a-deploy'),
      dependencyFact('d1', 'f-z', 'f-a'),
    ];
    // Identical logical state; the completed action just has a different title/id.
    const variantB = [
      actionFact('f-b', 'b-review'),
      actionFact('f-0', 'a0-setup', 'COMPLETED'),
      actionFact('f-a', 'a-deploy'),
      dependencyFact('d1', 'f-0', 'f-a'),
    ];

    const routeA = buildRoute(variantA);
    const routeB = buildRoute(variantB);
    expect(routeA.focusActionId).toBe(routeB.focusActionId);
    // Relative order of the two open actions must match in both variants.
    const orderA = routeA.steps.filter(s => s.status !== RouteStepStatus.COMPLETED).map(s => s.actionId);
    const orderB = routeB.steps.filter(s => s.status !== RouteStepStatus.COMPLETED).map(s => s.actionId);
    expect(orderA).toEqual(orderB);
  });

  it('ADR-002: BLOCKED steps use ranking factors before the stable title tie-break', () => {
    const facts = [
      actionFact('f-root', 'Apply for the program'),
      actionFact('f-x', 'Zeta follow-up'),
      actionFact('f-y', 'Alpha follow-up'),
      actionFact('f-deep', 'Final review'),
      dependencyFact('d1', 'f-root', 'f-x'),
      dependencyFact('d2', 'f-root', 'f-y'),
      dependencyFact('d3', 'f-x', 'f-deep'),
    ];
    const route = buildRoute(facts);
    const blockedOrder = route.steps
      .filter(s => s.status === RouteStepStatus.BLOCKED)
      .map(s => s.title);
    // Zeta unlocks Final review, so canonical unlock value ranks it before
    // alphabetically earlier Alpha; the deeper successor still follows both.
    expect(blockedOrder).toEqual(['Zeta follow-up', 'Alpha follow-up', 'Final review']);
  });

  it('rejects a dangling BLOCKS edge instead of making the dependent Action eligible', () => {
    const facts = [
      actionFact('f-a', 'Attend orientation'),
      dependencyFact('d1', 'f-ghost', 'f-a'),
    ];
    expect(() => buildRoute(facts)).toThrow(/unknown action/i);
  });

  it('ranks a hard prerequisite ahead of an unrelated alphabetically earlier Action', () => {
    const facts = [
      actionFact('f-optional', 'Apply for an optional program'),
      actionFact('f-prerequisite', 'Resolve the identification prerequisite'),
      actionFact('f-onboarding', 'Start employment onboarding'),
      dependencyFact('d1', 'f-prerequisite', 'f-onboarding'),
    ];

    expect(buildRoute(facts).focusActionId).toBe('f-prerequisite');
  });

  it('applies the canonical ranking tuple before the stable title/id tie-break', () => {
    const facts = [
      actionFact('f-effort', 'A low-effort optional Action', 'OPEN', 'desc', { effortCost: 1 }),
      actionFact('f-obligation', 'Protect a mandatory obligation', 'OPEN', 'desc', {
        mandatoryObligation: true,
        effortCost: 10,
      }),
      actionFact('f-deadline', 'Protect a critical deadline', 'OPEN', 'desc', {
        criticalDeadline: true,
        deadline: '2026-07-14T12:00:00.000Z',
        effortCost: 20,
      }),
    ];

    const route = buildRoute(facts);
    expect(route.focusActionId).toBe('f-deadline');
    expect(route.steps.map(step => step.actionId)).toEqual([
      'f-deadline',
      'f-obligation',
      'f-effort',
    ]);
    expect(route.steps[0].reasonCodes).toContain('CRITICAL_DEADLINE');
  });

  it('REQUIRES dependency is honored as the reverse of BLOCKS', () => {
    const facts = [
      actionFact('f-onboard', 'Complete employment onboarding'),
      actionFact('f-id', 'Obtain a state identification card'),
      // onboarding REQUIRES the identification card
      dependencyFact('d1', 'f-onboard', 'f-id', 'REQUIRES'),
    ];
    const route = buildRoute(facts);
    expect(route.focusActionId).toBe('f-id');
    expect(route.steps.find(s => s.actionId === 'f-onboard')!.status).toBe(RouteStepStatus.BLOCKED);
  });

  it('GF-007: completing the Focus Action advances focus to the unlocked successor', () => {
    const before = buildRoute(gf001Facts());
    expect(before.focusActionId).toBe('f-id');

    const afterFacts = gf001Facts().map(f =>
      f.id === 'f-id'
        ? actionFact('f-id', 'Obtain a state identification card', 'COMPLETED')
        : f
    );
    const after = buildRoute(afterFacts);
    expect(after.focusActionId).toBe('f-onboard');
    expect(after.steps.find(s => s.actionId === 'f-housing')!.status).toBe(RouteStepStatus.UPCOMING);
  });

  it('GF-002: identification completion makes all three dependent Actions available', () => {
    const facts = [
      actionFact('f-id', 'Obtain a state identification card'),
      actionFact('f-work', 'Complete employment onboarding'),
      actionFact('f-home', 'Submit the housing application'),
      actionFact('f-bank', 'Open a checking account'),
      dependencyFact('d1', 'f-id', 'f-work'),
      dependencyFact('d2', 'f-id', 'f-home'),
      dependencyFact('d3', 'f-id', 'f-bank'),
    ];
    const before = buildRoute(facts);
    const after = buildRoute(
      facts.map(f =>
        f.id === 'f-id'
          ? actionFact('f-id', 'Obtain a state identification card', 'COMPLETED')
          : f
      )
    );

    expect(computeRouteDifference(before, after).newlyAvailable.map(s => s.actionId).sort())
      .toEqual(['f-bank', 'f-home', 'f-work']);
  });

  it('GF-003: transportation loss produces a meaningful deterministic Reroute', () => {
    const before = buildRoute([
      actionFact('f-work', 'Travel to employment onboarding'),
      actionFact('f-call', 'Call your supervision officer'),
    ]);
    const after = buildRoute([
      actionFact('f-transport', 'Restore transportation access'),
      actionFact('f-work', 'Travel to employment onboarding'),
      actionFact('f-call', 'Call your supervision officer'),
      dependencyFact('d-transport', 'f-transport', 'f-work'),
    ]);
    const difference = computeRouteDifference(before, after);

    expect(after.focusActionId).toBe('f-transport');
    expect(difference.newlyBlocked.map(s => s.actionId)).toContain('f-work');
    expect(difference.isMeaningful).toBe(true);
  });

  it('GF-004: a housing blocker keeps the affected Action blocked with an explanation', () => {
    const route = buildRoute([
      actionFact('f-resolve', 'Request a housing denial review'),
      actionFact('f-home', 'Complete the housing application'),
      dependencyFact('d-home', 'f-resolve', 'f-home'),
    ]);
    const housing = route.steps.find(s => s.actionId === 'f-home')!;

    expect(housing.status).toBe(RouteStepStatus.BLOCKED);
    expect(housing.reasonCodes).toContain('BLOCKED_BY_DEPENDENCY');
    expect(housing.explanation).toContain('Request a housing denial review');
  });

  it('GF-005: a mandatory supervision conflict outranks a lower-effort Action', () => {
    const route = buildRoute([
      actionFact('f-shift', 'Resolve the work schedule conflict', 'OPEN', 'desc', {
        mandatoryObligation: true,
        conflictAvoidance: 10,
        effortCost: 10,
      }),
      actionFact('f-optional', 'Complete an optional worksheet', 'OPEN', 'desc', {
        effortCost: 1,
      }),
    ]);

    expect(route.focusActionId).toBe('f-shift');
    expect(route.steps[0].reasonCodes).toContain('MANDATORY_OBLIGATION');
    expect(route.steps[0].reasonCodes).toContain('CONFLICT_AVOIDANCE');
  });

  it('keeps a standing Constraint as a note when no Action can take care of it', () => {
    const curfew = {
      constraintType: 'TIME',
      description: 'Home by 9 PM',
      status: 'ACTIVE',
      targetActionIds: ['f-work'],
    };
    const route = buildRoute([
      actionFact('f-work', 'Apply at the warehouse'),
      domainFact('f-constraint', 'CONSTRAINT', curfew),
    ]);

    expect(route.focusActionId).toBe('f-work');
    expect(route.steps[0].blockedBy).toEqual([]);
    expect(route.steps[0].limits).toEqual(['Home by 9 PM']);
    expect(route.steps[0].constraintIds).toEqual(['f-constraint']);
  });

  it('makes an Action wait when another Action takes care of its Constraint', () => {
    const route = buildRoute([
      actionFact('f-work', 'Go to work'),
      actionFact('f-ride', 'Find a ride'),
      domainFact('f-constraint', 'CONSTRAINT', {
        constraintType: 'TRANSPORTATION',
        description: 'No ride',
        status: 'ACTIVE',
        targetActionIds: ['f-work'],
        resolutionActionId: 'f-ride',
      }),
    ]);

    expect(route.focusActionId).toBe('f-ride');
    expect(route.steps[1]).toMatchObject({ status: RouteStepStatus.BLOCKED, blockedBy: ['Find a ride'] });
    expect(route.steps[1].limits).toBeUndefined();
  });

  it('derives Deadline urgency from a confirmed Deadline Fact', () => {
    const route = buildRoute([
      actionFact('f-optional', 'Attend optional orientation'),
      actionFact('f-deadline-action', 'Submit time-sensitive paperwork'),
      domainFact('f-deadline', 'DEADLINE', {
        title: 'Paperwork deadline',
        dueAt: '2026-07-15T12:00:00.000Z',
        severity: 'CRITICAL',
        targetActionId: 'f-deadline-action',
      }),
    ]);

    expect(route.focusActionId).toBe('f-deadline-action');
    expect(route.steps[0].reasonCodes).toContain('CRITICAL_DEADLINE');
  });

  it('turns an unsatisfied hard Requirement with a resolution Action into an ordering dependency', () => {
    const route = buildRoute([
      actionFact('f-resolve', 'Obtain the required document'),
      actionFact('f-submit', 'Submit the application'),
      domainFact('f-requirement', 'REQUIREMENT', {
        description: 'A current identity document is required.',
        status: 'UNSATISFIED',
        hardness: 'HARD',
        targetActionId: 'f-submit',
        resolutionActionId: 'f-resolve',
      }),
    ]);

    expect(route.focusActionId).toBe('f-resolve');
    expect(route.steps.find(step => step.actionId === 'f-submit')?.status)
      .toBe(RouteStepStatus.BLOCKED);
  });

  it('GF-006: an updated critical Deadline deterministically reprioritizes the Action', () => {
    const before = buildRoute([
      actionFact('f-a', 'Submit the application'),
      actionFact('f-b', 'Attend orientation'),
    ]);
    const after = buildRoute([
      actionFact('f-a', 'Submit the application', 'OPEN', 'desc', {
        criticalDeadline: true,
        deadline: '2026-07-15T12:00:00.000Z',
      }),
      actionFact('f-b', 'Attend orientation'),
    ]);

    expect(before.focusActionId).toBe('f-b');
    expect(after.focusActionId).toBe('f-a');
    expect(computeRouteDifference(before, after).focusActionChanged).toBe(true);
    expect(computeRouteDifference(before, after).deadlineChanges).toEqual([
      expect.objectContaining({
        actionId: 'f-a',
        title: 'Submit the application',
        previousDeadline: undefined,
        newDeadline: '2026-07-15T12:00:00.000Z',
      }),
    ]);
  });

  it('GF-008: a Proposed Fact is rejected before it can enter routing', () => {
    const proposed = {
      ...actionFact('f-proposed', 'Unconfirmed Action'),
      status: FactStatus.Proposed,
    };
    expect(() => buildRoute([actionFact('f-confirmed', 'Confirmed Action'), proposed]))
      .toThrow(/non-confirmed/i);
  });

  it('GF-010: all actions completed yields a COMPLETED Route with no focus', () => {
    const facts = [
      actionFact('f-a', 'First step', 'COMPLETED'),
      actionFact('f-b', 'Second step', 'COMPLETED'),
    ];
    const route = buildRoute(facts);
    expect(route.status).toBe(RouteStatus.COMPLETED);
    expect(route.focusActionId).toBeUndefined();
  });

  it('Empty graph yields an EMPTY Route', () => {
    const route = buildRoute([]);
    expect(route.status).toBe(RouteStatus.EMPTY);
    expect(route.steps).toEqual([]);
  });

  it('ONLY_ELIGIBLE_ACTION reason code when a single action is available', () => {
    const route = buildRoute([actionFact('f-a', 'Attend orientation')]);
    const focus = route.steps[0];
    expect(focus.reasonCodes).toContain('ONLY_ELIGIBLE_ACTION');
  });
});

describe('FactLifecycle', () => {
  it('supersedes a Confirmed Fact while preserving the replacement link', () => {
    const current = actionFact('f-old', 'Old Action');
    const replacement = actionFact('f-new', 'Corrected Action');

    const superseded = FactLifecycle.supersede(current, replacement);
    expect(superseded.status).toBe(FactStatus.Superseded);
    expect(superseded.supersededByFactId).toBe('f-new');
  });

  it('expires only a Confirmed Fact', () => {
    const current = actionFact('f-current', 'Time-limited Action');
    expect(FactLifecycle.expire(current).status).toBe(FactStatus.Expired);
    expect(() => FactLifecycle.expire({ ...current, status: FactStatus.Proposed }))
      .toThrow(/confirmed/i);
  });
});

describe('GraphVersion', () => {
  it('rejects hard cycles across ordering dependencies', () => {
    const facts = [
      actionFact('f-a', 'A'),
      actionFact('f-b', 'B'),
      dependencyFact('d1', 'f-a', 'f-b'),
      dependencyFact('d2', 'f-b', 'f-a'),
    ];
    expect(() => new GraphVersion('g', facts)).toThrow(/cycle/i);
  });

  it('rejects non-confirmed facts (ADR-004 trust boundary)', () => {
    const proposed = {
      id: 'f-p',
      payload: { key: 'ACTION', value: { title: 'T', description: '', status: 'OPEN' } },
      status: FactStatus.Proposed,
    } as Fact;
    expect(() => new GraphVersion('g', [proposed])).toThrow(/confirmed/i);
  });

  it('rejects route-affecting facts without provenance', () => {
    const missingProvenance = actionFact('f-a', 'Attend orientation');
    delete missingProvenance.provenance;
    expect(() => new GraphVersion('g', [missingProvenance])).toThrow(/provenance/i);
  });

  it('rejects duplicate Action ids', () => {
    expect(() =>
      new GraphVersion('g', [
        actionFact('f-a', 'Attend orientation'),
        actionFact('f-a', 'Duplicate orientation'),
      ])
    ).toThrow(/duplicate/i);
  });
});

describe('computeRouteDifference', () => {
  it('GF-009: reports focus change, newly available, and completed actions', () => {
    const gf001Facts = [
      actionFact('f-id', 'Obtain a state identification card'),
      actionFact('f-onboard', 'Complete employment onboarding'),
      dependencyFact('d1', 'f-id', 'f-onboard'),
    ];
    const before = buildRoute(gf001Facts);

    const afterFacts = [
      actionFact('f-id', 'Obtain a state identification card', 'COMPLETED'),
      actionFact('f-onboard', 'Complete employment onboarding'),
      dependencyFact('d1', 'f-id', 'f-onboard'),
    ];
    const after = buildRoute(afterFacts);

    const diff = computeRouteDifference(before, after);
    expect(diff.focusActionChanged).toBe(true);
    expect(diff.newlyAvailable.map(s => s.actionId)).toEqual(['f-onboard']);
    expect(diff.completed.map(s => s.actionId)).toEqual(['f-id']);
    expect(diff.newlyBlocked).toEqual([]);
    expect(diff.isMeaningful).toBe(true);
  });

  it('identical before/after routes produce an empty difference', () => {
    const facts = [actionFact('f-a', 'Attend orientation')];
    const diff = computeRouteDifference(buildRoute(facts), buildRoute(facts));
    expect(diff.focusActionChanged).toBe(false);
    expect(diff.newlyAvailable).toEqual([]);
    expect(diff.newlyBlocked).toEqual([]);
    expect(diff.moved).toEqual([]);
    expect(diff.completed).toEqual([]);
    expect(diff.added).toEqual([]);
    expect(diff.removed).toEqual([]);
    expect(diff.isMeaningful).toBe(false);
  });

  it('classifies a newly added actionable step as newly available', () => {
    const before = buildRoute([actionFact('f-a', 'Existing Action')], 'g-before', 's-before');
    const after = buildRoute(
      [actionFact('f-a', 'Existing Action'), actionFact('f-b', 'Newly confirmed Action')],
      'g-after',
      's-after'
    );

    const diff = computeRouteDifference(before, after);
    expect(diff.added.map(s => s.actionId)).toContain('f-b');
    expect(diff.newlyAvailable.map(s => s.actionId)).toContain('f-b');
  });

  it('reports when a confirmed mandatory Obligation starts or stops influencing an Action', () => {
    const before = buildRoute([
      actionFact('f-a', 'Attend required appointment'),
      actionFact('f-b', 'Submit follow-up form'),
    ]);
    const after = buildRoute([
      actionFact('f-a', 'Attend required appointment', 'OPEN', 'desc', {
        mandatoryObligation: true,
      }),
      actionFact('f-b', 'Submit follow-up form'),
    ]);

    expect(computeRouteDifference(before, after).obligationChanges).toEqual([
      expect.objectContaining({
        actionId: 'f-a',
        title: 'Attend required appointment',
        wasMandatory: false,
        isMandatory: true,
      }),
    ]);
  });

  it('reports confirmed Constraint references added to an Action', () => {
    const actions = [
      actionFact('f-a', 'Attend the appointment'),
      actionFact('f-b', 'Arrange transportation'),
    ];
    const before = buildRoute([
      ...actions,
      domainFact('f-constraint', 'CONSTRAINT', {
        constraintType: 'TRANSPORTATION',
        description: 'No transportation is available.',
        status: 'RESOLVED',
        targetActionIds: ['f-a'],
      }),
    ]);
    const after = buildRoute([
      ...actions,
      domainFact('f-constraint', 'CONSTRAINT', {
        constraintType: 'TRANSPORTATION',
        description: 'No transportation is available.',
        status: 'ACTIVE',
        targetActionIds: ['f-a'],
        resolutionActionId: 'f-b',
      }),
    ]);

    expect(computeRouteDifference(before, after).constraintChanges).toEqual([
      expect.objectContaining({
        actionId: 'f-a',
        title: 'Attend the appointment',
        addedConstraintIds: ['f-constraint'],
        removedConstraintIds: [],
      }),
    ]);
  });

  it('reports a reopened Action even when no rank or Focus Action changed', () => {
    const before = buildRoute([
      actionFact('f-a', 'Attend orientation'),
      actionFact('f-b', 'Bring the letter', 'COMPLETED'),
    ]);
    const after = buildRoute([
      actionFact('f-a', 'Attend orientation'),
      actionFact('f-b', 'Bring the letter'),
    ]);

    const diff = computeRouteDifference(before, after);
    expect(diff.focusActionChanged).toBe(false);
    expect(diff.moved).toEqual([]);
    expect(diff.reopened.map(step => step.actionId)).toEqual(['f-b']);
    expect(diff.isMeaningful).toBe(true);
  });

  it('reports a blocked Action that is now waiting on something else', () => {
    const actions = [actionFact('f-job', 'Start the job'), actionFact('f-id', 'Get your state ID')];
    const requirement = {
      description: 'A state ID',
      status: 'UNSATISFIED',
      hardness: 'HARD',
      targetActionId: 'f-job',
    };
    const before = buildRoute([...actions, domainFact('f-req', 'REQUIREMENT', requirement)]);
    const after = buildRoute([
      ...actions,
      domainFact('f-req', 'REQUIREMENT', { ...requirement, resolutionActionId: 'f-id' }),
    ]);

    const diff = computeRouteDifference(before, after);
    expect(diff.blockerChanges).toEqual([
      expect.objectContaining({
        actionId: 'f-job',
        previousBlockedBy: ['A state ID'],
        newBlockedBy: ['Get your state ID'],
      }),
    ]);
    expect(diff.isMeaningful).toBe(true);
    expect(computeRouteDifference(after, after).blockerChanges).toEqual([]);
  });

  it('never states a deadline date, because the engine does not know the reader\'s time zone', () => {
    // 11:59 PM on December 30 in New York is already December 31 in UTC.
    const route = buildRoute([
      actionFact('f-form', 'Submit the form'),
      domainFact('f-deadline', 'DEADLINE', {
        title: 'Form deadline',
        dueAt: '2026-12-31T04:59:00.000Z',
        severity: 'CRITICAL',
        targetActionId: 'f-form',
      }),
    ]);

    expect(route.steps[0].explanation).toBe(
      'This comes next because of its due date.'
    );
    expect(route.steps[0].deadline).toBe('2026-12-31T04:59:00.000Z');
  });

  it('puts any step with a due date first and says why, critical or not', () => {
    const route = buildRoute([
      actionFact('f-other', 'Call the clinic'),
      actionFact('f-form', 'Submit the form'),
      domainFact('f-deadline', 'DEADLINE', {
        title: 'Form deadline',
        dueAt: '2026-12-31T04:59:00.000Z',
        severity: 'LOW',
        targetActionId: 'f-form',
      }),
    ]);

    expect(route.focusActionId).toBe('f-form');
    expect(route.steps[0].reasonCodes).not.toContain('CRITICAL_DEADLINE');
    expect(route.steps[0].explanation).toBe('This comes next because of its due date.');
  });

  it('names the step with the due date when a prerequisite opens more than one', () => {
    const facts = [
      actionFact('id', 'Get your state ID'),
      actionFact('a-job', 'Complete the job paperwork'),
      actionFact('home', 'Submit the housing application'),
      dependencyFact('d1', 'id', 'a-job'),
      dependencyFact('d2', 'id', 'home'),
    ];
    expect(buildRoute(facts).steps[0].explanation).toBe(
      'This comes next because it is required before you can complete the job paperwork.'
    );
    const due = domainFact('due', 'DEADLINE', {
      title: 'Housing',
      dueAt: '2026-12-31T04:59:00.000Z',
      severity: 'CRITICAL',
      targetActionId: 'home',
    });
    expect(buildRoute([...facts, due]).steps[0].explanation).toBe(
      'This comes next because it is required before “Submit the housing application,” which has a due date.'
    );
  });

  it('says only the Focus Action comes next', () => {
    const route = buildRoute([
      actionFact('a', 'First'),
      actionFact('b', 'Second'),
      actionFact('c', 'Third'),
      actionFact('d', 'Fourth'),
      dependencyFact('d1', 'a', 'b'),
      dependencyFact('d2', 'c', 'd'),
    ]);
    const available = route.steps.filter(step => step.status !== RouteStepStatus.BLOCKED);
    expect(available.map(step => step.explanation)).toEqual([
      'This comes next because it is required before “Second.”',
      'You can do this now. It is required before “Fourth.”',
    ]);
  });
});

describe('appointmentChanges', () => {
  const appointment = (id: string, title: string, startAt: string, status = 'ACTIVE') =>
    domainFact(id, 'OBLIGATION', { title, status, startAt });
  const jan20 = '2027-01-20T14:00:00.000Z';
  const jan3 = '2027-01-03T14:00:00.000Z';

  it('reports an appointment added, taken off, and left alone', () => {
    const court = appointment('court', 'Court', jan20);
    expect(appointmentChanges([], [court])).toEqual([{ title: 'Court', newStart: jan20 }]);
    expect(appointmentChanges([court], [])).toEqual([{ title: 'Court', previousStart: jan20 }]);
    expect(appointmentChanges([court], [court])).toEqual([]);
  });

  it('reads a correction, which replaces the Fact, as one appointment that moved', () => {
    expect(
      appointmentChanges([appointment('old', 'Court', jan20)], [appointment('new', 'Court', jan3)])
    ).toEqual([{ title: 'Court', previousStart: jan20, newStart: jan3 }]);
  });

  it('ignores a correction that changes neither its name nor its time', () => {
    expect(
      appointmentChanges([appointment('old', 'Court', jan20)], [appointment('new', 'Court', jan20)])
    ).toEqual([]);
    expect(
      appointmentChanges([appointment('old', 'Cort', jan20)], [appointment('new', 'Court', jan20)])
    ).toEqual([{ title: 'Court', previousTitle: 'Cort', previousStart: jan20, newStart: jan20 }]);
  });

  it('counts only active appointments', () => {
    expect(appointmentChanges([], [appointment('x', 'Court', jan20, 'CANCELLED')])).toEqual([]);
  });

  it('makes a Route Difference meaningful even when no step moved', () => {
    const route = buildRoute([actionFact('a', 'First')]);
    const change = { title: 'Court', previousStart: jan20, newStart: jan3 };
    const difference = computeRouteDifference(route, route, [change]);
    expect(difference.isMeaningful).toBe(true);
    expect(difference.appointmentChanges).toEqual([change]);
    expect(computeRouteDifference(route, route).isMeaningful).toBe(false);
  });
});
