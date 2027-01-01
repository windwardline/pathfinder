import type { DemonstrationScenarioId } from './demo-scenario-catalog';

// Server-side fixture details. Client Components import only the metadata-only
// catalog so Dependency Graph infrastructure never enters the browser bundle.

interface ScenarioAction {
  ref: string;
  title: string;
  description: string;
  actionStatus: 'OPEN' | 'COMPLETED';
  factStatus?: 'PROPOSED' | 'CONFIRMED';
  sourceText?: string;
  goalRef?: string;
  routing?: {
    criticalDeadline?: boolean;
    deadline?: string;
    mandatoryObligation?: boolean;
    conflictAvoidance?: number;
    effortCost?: number;
  };
}

interface ScenarioGoal {
  ref: string;
  title: string;
  status: 'ACTIVE' | 'ACHIEVED' | 'PAUSED' | 'ABANDONED';
  priority: number;
}

interface ScenarioRequirement {
  description: string;
  status: 'UNSATISFIED' | 'SATISFIED' | 'WAIVED' | 'UNKNOWN';
  hardness: 'HARD' | 'SOFT';
  targetRef: string;
  resolutionRef?: string;
}

interface ScenarioConstraint {
  factStatus?: 'PROPOSED' | 'CONFIRMED';
  constraintType: 'TIME' | 'TRANSPORTATION' | 'FINANCIAL' | 'LOCATION' | 'AVAILABILITY' | 'ACCESSIBILITY' | 'POLICY';
  description: string;
  status: 'ACTIVE' | 'INACTIVE' | 'SUPERSEDED';
  targetRefs: string[];
  resolutionRef?: string;
}

interface ScenarioObligation {
  factStatus?: 'PROPOSED' | 'CONFIRMED';
  title: string;
  status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  /** Days from today, and the time in Virginia. */
  startsInDays: number;
  startsAt: string;
  durationHours?: number;
  conflictRefs?: string[];
  resolutionRef?: string;
}

interface ScenarioDeadline {
  factStatus?: 'PROPOSED' | 'CONFIRMED';
  title: string;
  /** Days from today, and the time in Virginia. */
  dueInDays: number;
  dueAt: string;
  severity: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  targetRef: string;
}

interface ScenarioBlocker {
  factStatus?: 'PROPOSED' | 'CONFIRMED';
  targetRef: string;
  reasonCode: string;
  description: string;
  active: boolean;
  resolutionRef?: string;
}

interface ScenarioDependency {
  prerequisiteRef: string;
  dependentRef: string;
}

export interface DemonstrationScenario {
  id: DemonstrationScenarioId;
  title: string;
  objective: string;
  actions: ScenarioAction[];
  dependencies: ScenarioDependency[];
  goals?: ScenarioGoal[];
  requirements?: ScenarioRequirement[];
  constraints?: ScenarioConstraint[];
  obligations?: ScenarioObligation[];
  deadlines?: ScenarioDeadline[];
  blockers?: ScenarioBlocker[];
}

const baseActions = (): ScenarioAction[] => [
  {
    ref: 'birth-certificate',
    title: 'Request your birth certificate',
    description: 'Order a certified copy from the county records office.',
    actionStatus: 'COMPLETED',
    sourceText: 'Bring a certified birth certificate to your ID appointment. — Identification guidance packet',
  },
  {
    ref: 'state-id',
    title: 'Obtain a state identification card',
    description: 'Visit the DMV with your birth certificate and proof of address.',
    actionStatus: 'OPEN',
    sourceText: 'A current state ID is required before onboarding paperwork can be processed. — Harbor Light Logistics offer letter',
  },
  {
    ref: 'employment-onboarding',
    title: 'Complete employment onboarding at Harbor Light Logistics',
    description: 'Submit your I-9 and direct-deposit forms to HR.',
    actionStatus: 'OPEN',
    sourceText: 'Please complete onboarding within two weeks of your start date. — Harbor Light Logistics offer letter',
  },
  {
    ref: 'housing-application',
    title: 'Submit the housing application at Riverside Commons',
    description: 'File the supportive-housing application with a copy of your state ID.',
    actionStatus: 'OPEN',
    sourceText: 'Applications require a government-issued photo ID. — Riverside Commons application checklist',
  },
  {
    ref: 'checking-account',
    title: 'Open a checking account',
    description: 'A basic account lets your paychecks arrive by direct deposit.',
    actionStatus: 'OPEN',
    sourceText: 'Direct deposit requires an active checking account. — Harbor Light Logistics onboarding guide',
  },
  {
    ref: 'supervision-checkin',
    title: 'Schedule your weekly supervision check-in',
    description: 'Set a recurring time that will not conflict with your work shifts.',
    actionStatus: 'OPEN',
    sourceText: 'Check-ins are required weekly; reschedule at least 48 hours ahead. — Supervision schedule',
  },
];

const baseDependencies = (): ScenarioDependency[] => [
  { prerequisiteRef: 'birth-certificate', dependentRef: 'state-id' },
  { prerequisiteRef: 'state-id', dependentRef: 'employment-onboarding' },
  { prerequisiteRef: 'state-id', dependentRef: 'housing-application' },
  { prerequisiteRef: 'state-id', dependentRef: 'checking-account' },
];

function withStateIdCompleted(): ScenarioAction[] {
  return baseActions().map(action =>
    action.ref === 'state-id' ? { ...action, actionStatus: 'COMPLETED' } : action
  );
}

export const DEMONSTRATION_SCENARIOS: DemonstrationScenario[] = [
  {
    id: 'SD-001',
    title: 'First-Time User',
    objective: 'Generate an initial Route from Confirmed Facts.',
    actions: baseActions(),
    dependencies: baseDependencies(),
  },
  {
    id: 'SD-002',
    title: 'Identification Completed',
    objective: 'Demonstrate prerequisite unlock behavior.',
    actions: withStateIdCompleted(),
    dependencies: baseDependencies(),
  },
  {
    id: 'SD-003',
    title: 'Transportation Lost',
    objective: 'Show a meaningful Reroute after a confirmed transportation constraint.',
    actions: [
      {
        ref: 'restore-transportation',
        title: 'Find another ride to work',
        description: 'Ask a coworker, check the bus, or ask your officer about ride help.',
        actionStatus: 'OPEN',
      },
      {
        ref: 'employment-onboarding',
        title: 'Go to your first day of work',
        description: 'Bring your ID and the forms they sent you.',
        actionStatus: 'OPEN',
      },
      {
        ref: 'supervision-call',
        title: 'Call your supervision officer',
        description: 'Ask which day your weekly check-in is.',
        actionStatus: 'OPEN',
      },
    ],
    dependencies: [],
    constraints: [
      {
        factStatus: 'PROPOSED',
        constraintType: 'TRANSPORTATION',
        description: 'Your ride to work fell through.',
        status: 'ACTIVE',
        targetRefs: ['employment-onboarding'],
        resolutionRef: 'restore-transportation',
      },
    ],
  },
  {
    id: 'SD-004',
    title: 'Housing Application Denied',
    objective: 'Demonstrate Blocker creation and explanation.',
    actions: [
      {
        ref: 'denial-review',
        title: 'Ask Riverside Commons to review the denial',
        description: 'Write to them before the date on the letter. Say what has changed.',
        actionStatus: 'OPEN',
        routing: { effortCost: 1 },
      },
      {
        ref: 'housing-application',
        title: 'Send Riverside Commons a new application',
        description: 'Send the form again with a copy of your state ID.',
        actionStatus: 'OPEN',
        routing: { effortCost: 10 },
      },
    ],
    dependencies: [],
    blockers: [
      {
        factStatus: 'PROPOSED',
        targetRef: 'housing-application',
        reasonCode: 'HOUSING_DENIAL_REVIEW',
        description: 'Riverside Commons turned down the first application.',
        active: true,
        resolutionRef: 'denial-review',
      },
    ],
  },
  {
    id: 'SD-005',
    title: 'Work Schedule Conflict',
    objective: 'Show deterministic handling of conflicting Obligations.',
    actions: [
      {
        ref: 'schedule-conflict',
        title: 'Ask your manager to move the shift that clashes',
        description: 'Your check-in and your shift are at the same time.',
        actionStatus: 'OPEN',
        routing: { effortCost: 1 },
      },
      {
        ref: 'next-week-hours',
        title: 'Agree on next week’s hours',
        description: 'Write down the days and times you will work.',
        actionStatus: 'OPEN',
        routing: { effortCost: 10 },
      },
    ],
    dependencies: [],
    obligations: [
      {
        factStatus: 'PROPOSED',
        title: 'Supervision check-in',
        status: 'ACTIVE',
        startsInDays: 1,
        startsAt: '10:00',
        durationHours: 1,
        conflictRefs: ['next-week-hours'],
        resolutionRef: 'schedule-conflict',
      },
    ],
  },
  {
    id: 'SD-006',
    title: 'Deadline Updated',
    objective: 'Demonstrate deterministic reprioritization.',
    actions: [
      {
        ref: 'deadline-paperwork',
        title: 'Send in your benefits paperwork',
        description: 'Fill in every page and keep a copy.',
        actionStatus: 'OPEN',
      },
      {
        ref: 'orientation',
        title: 'Go to work orientation',
        description: 'Ask HR for the next date.',
        actionStatus: 'OPEN',
      },
    ],
    dependencies: [],
    deadlines: [
      {
        factStatus: 'PROPOSED',
        title: 'Benefits paperwork due',
        dueInDays: 2,
        dueAt: '17:00',
        severity: 'CRITICAL',
        targetRef: 'deadline-paperwork',
      },
    ],
  },
  {
    id: 'SD-007',
    title: 'Focus Action Completed',
    objective: 'Show advancement to the next Focus Action.',
    actions: baseActions(),
    dependencies: baseDependencies(),
  },
  {
    id: 'SD-008',
    title: 'Proposed Fact Review',
    objective: 'Demonstrate that Proposed Facts do not affect routing.',
    actions: [
      ...baseActions(),
      {
        ref: 'transit-pass',
        title: 'Apply for a transit pass',
        description: 'Ask about a lower fare for people starting work.',
        actionStatus: 'OPEN',
        factStatus: 'PROPOSED',
      },
    ],
    dependencies: baseDependencies(),
  },
  {
    id: 'SD-009',
    title: 'Fact Confirmation',
    objective: 'Demonstrate Route recalculation after confirmation.',
    actions: [
      ...baseActions(),
      {
        ref: 'transit-pass',
        title: 'Apply for a transit pass',
        description: 'Ask about a lower fare for people starting work.',
        actionStatus: 'OPEN',
        factStatus: 'PROPOSED',
      },
    ],
    dependencies: baseDependencies(),
  },
  {
    id: 'SD-010',
    title: 'Route Completion',
    objective: 'Demonstrate successful completion of all Goals.',
    actions: baseActions().map(action => ({ ...action, actionStatus: 'COMPLETED' })),
    dependencies: baseDependencies(),
    goals: [
      {
        ref: 'stable-reentry',
        title: 'Establish a stable reentry foundation',
        status: 'ACHIEVED',
        priority: 100,
      },
    ],
  },
];

export function findDemonstrationScenario(id: string): DemonstrationScenario | undefined {
  return DEMONSTRATION_SCENARIOS.find(scenario => scenario.id === id);
}
