import {
  FactStatus,
  GraphVersion,
  RouteEngine,
  RoutingSnapshot,
  computeRouteDifference,
  type Fact,
  type RouteStep,
  type RouteVersion,
} from '@pathfinder/core';
import { DEMONSTRATION_SCENARIOS } from './demo-scenarios';
import { summarizeReroute, type SummaryRow } from './reroute-summary';

const SCENARIO = DEMONSTRATION_SCENARIOS[0];
/** Shorter names for a visitor. The signed-in demonstration keeps its own. */
const TITLES: Record<string, string> = {
  'state-id': 'Get a state ID',
  'employment-onboarding': 'Finish the job paperwork at Harbor Light',
  'housing-application': 'Apply for housing at Riverside Commons',
  'checking-account': 'Open a bank account',
  'supervision-checkin': 'Set a weekly check-in with the probation officer',
};
const RIDE = {
  ref: 'restore-transportation',
  title: 'Find another ride to work',
  description: 'Ask the employer, a friend, or a transit agency.',
  actionStatus: 'OPEN' as const,
};
const OPEN_STEPS = [...SCENARIO.actions.filter(action => action.actionStatus === 'OPEN'), RIDE].map(
  action => action.ref
);
const DAY = new Date(0);
/** The event itself is the heading, so a row that only repeats it is left out. */
const SHOWN = new Set(['Next', 'You can also do', 'Became blocked', 'Now waiting on', 'Moved up']);

/** Something that happens to the example person: `ride`, `deadline`, or a step they finish. */
export type ExampleEvent = string;
const EVENTS = new Set<ExampleEvent>([...OPEN_STEPS, 'ride', 'deadline']);

/** Reads events from the address. Anything unknown or repeated is dropped. */
export function readEvents(value: string | string[] | undefined): ExampleEvent[] {
  return [...new Set([value ?? []].flat())].filter(event => EVENTS.has(event));
}

function fact(id: string, payload: Fact['payload'], added = 0): Fact {
  return {
    id,
    payload,
    status: FactStatus.Confirmed,
    createdAt: new Date(DAY.getTime() + added),
    updatedAt: DAY,
    provenance: { source: 'demonstration' },
  };
}

function routeAfter(events: ExampleEvent[]): RouteVersion {
  const lostRide = events.includes('ride');
  const facts = [
    ...[...SCENARIO.actions, ...(lostRide ? [RIDE] : [])].map((action, index) =>
      fact(
        action.ref,
        {
          key: 'ACTION',
          value: {
            title: TITLES[action.ref] ?? action.title,
            description: action.description,
            status: events.includes(action.ref) ? 'COMPLETED' : action.actionStatus,
          },
        },
        index
      )
    ),
    ...SCENARIO.dependencies.map((link, index) =>
      fact(`link-${index}`, {
        key: 'DEPENDENCY',
        value: { sourceId: link.prerequisiteRef, targetId: link.dependentRef, type: 'BLOCKS' },
      })
    ),
    ...(lostRide
      ? [
          fact('ride', {
            key: 'CONSTRAINT',
            value: {
              constraintType: 'TRANSPORTATION',
              description: 'Their ride to work fell through.',
              status: 'ACTIVE',
              targetActionIds: ['employment-onboarding'],
              resolutionActionId: RIDE.ref,
            },
          }),
        ]
      : []),
    ...(events.includes('deadline')
      ? [
          fact('deadline', {
            key: 'DEADLINE',
            value: {
              title: 'Housing application due',
              dueAt: new Date(DAY.getTime() + 2 * 24 * 60 * 60_000).toISOString(),
              severity: 'CRITICAL',
              targetActionId: 'housing-application',
            },
          }),
        ]
      : []),
  ];
  return RouteEngine.generateRoute(
    new RoutingSnapshot('example', new GraphVersion('example', facts), facts)
  );
}

const open = (route: RouteVersion) => route.steps.filter(step => step.status !== 'COMPLETED');

/** The open steps of the first demonstration scenario, ordered by the Route Engine. */
export const exampleRoute = (): RouteStep[] => open(routeAfter([]));

/** Plays events in order. A step that is still waiting cannot be finished, so that event is dropped. */
export function playExample(events: ExampleEvent[]): {
  events: ExampleEvent[];
  open: RouteStep[];
  done: string[];
  changed: { title: string; rows: SummaryRow[] } | null;
} {
  const played: ExampleEvent[] = [];
  let route = routeAfter([]);
  let changed = null;
  for (const event of events) {
    const finishes = event !== 'ride' && event !== 'deadline';
    if (finishes && !open(route).some(step => step.actionId === event && step.status !== 'BLOCKED')) {
      continue;
    }
    played.push(event);
    const next = routeAfter(played);
    const summary = summarizeReroute({
      eventId: event,
      reason: finishes ? 'ACTION_COMPLETED' : 'FACT_CONFIRMED',
      difference: computeRouteDifference(route, next),
    });
    changed = { ...summary, rows: summary.rows.filter(row => SHOWN.has(row.label)) };
    route = next;
  }
  return {
    events: played,
    open: open(route),
    done: played
      .map(event => route.steps.find(step => step.actionId === event)?.title)
      .filter((title): title is string => title !== undefined),
    changed,
  };
}
