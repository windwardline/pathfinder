// Typed client for the Pathfinder APIs. Errors always surface — the UI never
// treats a failed request as an empty result.

import type { AppointmentChange, FoodAnswers, GuideAnswers, GuideRecord } from '@pathfinder/core';

export type StepStatus = 'FOCUS' | 'UPCOMING' | 'BLOCKED' | 'COMPLETED';
export type RouteStatus = 'ACTIVE' | 'BLOCKED' | 'COMPLETED' | 'EMPTY';
export type FactStatus = 'PROPOSED' | 'CONFIRMED' | 'REJECTED' | 'SUPERSEDED' | 'EXPIRED';

export interface RouteStep {
  actionId: string;
  title: string;
  description: string;
  status: StepStatus;
  reasonCodes: string[];
  explanation: string;
  rank: number;
  unlocks: string[];
  blockedBy: string[];
  provenance: Array<{
    source: string;
    confidence?: number;
    sourceText?: string;
    derivedFromFactId?: string;
  }>;
  deadline?: string;
  mandatoryObligation?: boolean;
  /** Standing limits to plan around, such as a curfew. */
  limits?: string[];
  /** What to bring, cost, and source, for a step saved from a guide. */
  guide?: GuideRecord;
}

export interface Route {
  id: string;
  status: RouteStatus;
  focusActionId: string | null;
  steps: RouteStep[];
}

export interface RouteObligation {
  id: string;
  title: string;
  startAt: string;
  endAt: string | null;
}

export interface RouteResponse {
  route: Route;
  obligations: RouteObligation[];
  proposedCount: number;
  confirmedCount: number;
  /** A made-up person's Route is loaded. */
  demonstration: boolean;
  versions: {
    application: string;
    schema: string;
    engine: string;
    ruleSet: string;
  };
}

export interface StepRef {
  actionId: string;
  title: string;
  reasonCodes: string[];
}

export interface RouteDifference {
  focusActionChanged: boolean;
  previousFocus?: StepRef;
  newFocus?: StepRef;
  added: StepRef[];
  removed: StepRef[];
  newlyAvailable: StepRef[];
  newlyBlocked: StepRef[];
  completed: StepRef[];
  /** Absent on Reroutes stored before Actions could be reopened. */
  reopened?: StepRef[];
  /** Absent on Reroutes stored before corrections were followed. */
  corrected?: Array<StepRef & { previousTitle?: string }>;
  moved: Array<StepRef & { fromRank: number; toRank: number }>;
  deadlineChanges: Array<
    StepRef & { previousDeadline?: string; newDeadline?: string }
  >;
  obligationChanges: Array<
    StepRef & { wasMandatory: boolean; isMandatory: boolean }
  >;
  constraintChanges: Array<
    StepRef & { addedConstraintIds: string[]; removedConstraintIds: string[] }
  >;
  /** Absent on Reroutes stored before blocker changes were recorded. */
  blockerChanges?: Array<
    StepRef & { previousBlockedBy: string[]; newBlockedBy: string[] }
  >;
  /** Absent on Reroutes stored before appointment changes were recorded. */
  appointmentChanges?: AppointmentChange[];
  isMeaningful: boolean;
}

export interface RerouteRecord {
  eventId: string;
  reason: string;
  difference: RouteDifference;
}

export interface FactPayload {
  key: 'ACTION' | 'DEPENDENCY' | 'GOAL' | 'REQUIREMENT' | 'OBLIGATION' | 'CONSTRAINT' | 'DEADLINE' | 'BLOCKER';
  value: {
    title?: string;
    description?: string;
    status?: string;
    priority?: number;
    goalId?: string;
    sourceId?: string;
    targetId?: string;
    type?: string;
    targetActionId?: string;
    targetActionIds?: string[];
    resolutionActionId?: string;
    constraintType?: string;
    hardness?: string;
    dueAt?: string;
    severity?: string;
    startAt?: string;
    endAt?: string;
    conflictActionIds?: string[];
    reasonCode?: string;
    active?: boolean;
  };
  sourceText?: string;
}

export interface FactRecord {
  id: string;
  status: FactStatus;
  payload: FactPayload | null;
  createdAt: string;
  updatedAt: string;
  supersedesFactId?: string | null;
  supersededByFactId?: string | null;
  expiresAt?: string | null;
  provenance?: Array<{
    id: string;
    source: string;
    sourceType: string;
    sourceReference: string;
    confidence: number | null;
    integrityHash: string;
    createdAt: string;
  }>;
}

export interface HistoryEntry {
  id: string;
  triggerReason: string;
  createdAt: string;
  difference: RouteDifference | null;
  newFocus: string | null;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** fetch rejects only when there was no answer at all, with a message in browser jargon. */
async function send(url: string, init: RequestInit): Promise<Response> {
  const res = await fetch(url, init).catch(() => {
    throw new ApiError('Pathfinder could not be reached. Check your connection and try again.', 0);
  });
  if (res.status === 401) {
    throw new ApiError('You were signed out. Reload the page to sign in again.', 401);
  }
  return res;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await send(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  let data: { error?: string; error_code?: string } & T;
  try {
    data = await res.json();
  } catch {
    throw new ApiError('The server returned an unexpected response.', res.status);
  }
  if (!res.ok) {
    throw new ApiError(
      data?.error || 'Something went wrong. Please try again.',
      res.status,
      data?.error_code
    );
  }
  return data;
}

const saveRoute = (path: string, answers: GuideAnswers | FoodAnswers, replaceExisting: boolean) =>
  request<{ outcome: 'saved' | 'unchanged' | 'replaced'; reroute: RerouteRecord | null }>(path, {
    method: 'POST',
    body: JSON.stringify({ answers, replaceExisting, idempotencyKey: crypto.randomUUID() }),
  });

export const api = {
  getRoute: () => request<RouteResponse>('/api/route'),
  getFacts: () => request<{ facts: FactRecord[] }>('/api/facts'),
  saveGuide: (answers: GuideAnswers, replaceExisting: boolean) =>
    saveRoute('/api/guide/virginia-id/save', answers, replaceExisting),
  saveFoodGuide: (answers: FoodAnswers, replaceExisting: boolean) =>
    saveRoute('/api/guide/virginia-food/save', answers, replaceExisting),
  getHistory: () => request<{ history: HistoryEntry[] }>('/api/history'),
  extract: (text: string) =>
    request<{ facts: FactRecord[]; omittedCandidates: number }>('/api/ai/extract', {
      method: 'POST',
      body: JSON.stringify({
        text,
        idempotencyKey: crypto.randomUUID(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    }),
  proposeAction: (title: string, description: string) =>
    request<{ fact: FactRecord }>('/api/facts', {
      method: 'POST',
      body: JSON.stringify({
        action: 'propose',
        payload: { key: 'ACTION', value: { title, description, status: 'OPEN' } },
        provenance: { source: 'user_input' },
        idempotencyKey: crypto.randomUUID(),
      }),
    }),
  proposeFact: (payload: FactPayload) =>
    request<{ fact: FactRecord }>('/api/facts', {
      method: 'POST',
      body: JSON.stringify({
        action: 'propose',
        payload,
        provenance: { source: 'user_input' },
        idempotencyKey: crypto.randomUUID(),
      }),
    }),
  confirmFact: (factId: string, resolutionActionId?: string) =>
    request<{ fact: FactRecord; reroute: RerouteRecord | null }>('/api/facts', {
      method: 'POST',
      body: JSON.stringify({
        action: 'confirm',
        factId,
        confirmationMethod: 'USER_REVIEW',
        ...(resolutionActionId ? { resolutionActionId } : {}),
        idempotencyKey: crypto.randomUUID(),
      }),
    }),
  rejectFact: (factId: string) =>
    request<{ fact: FactRecord }>('/api/facts', {
      method: 'POST',
      body: JSON.stringify({
        action: 'reject',
        factId,
        reasonCode: 'USER_REJECTED',
        idempotencyKey: crypto.randomUUID(),
      }),
    }),
  completeAction: (actionId: string) =>
    request<{ factId: string; reroute: RerouteRecord | null }>('/api/actions/complete', {
      method: 'POST',
      body: JSON.stringify({ actionId, idempotencyKey: crypto.randomUUID() }),
    }),
  reopenAction: (actionId: string) =>
    request<{ factId: string; reroute: RerouteRecord | null }>('/api/actions/reopen', {
      method: 'POST',
      body: JSON.stringify({ actionId, idempotencyKey: crypto.randomUUID() }),
    }),
  seedDemo: (scenarioId = 'SD-001', confirmReplaceExisting = false) =>
    request<{ scenarioId: string; scenarioTitle: string; seeded: number }>('/api/demo/seed', {
      method: 'POST',
      body: JSON.stringify({ scenarioId, confirmReplaceExisting }),
    }),
  clearDemo: () => request<{ success: true }>('/api/demo/seed', { method: 'DELETE' }),
  supersedeFact: (
    factId: string,
    replacementPayload: FactPayload,
    reasonCode = 'USER_CORRECTION'
  ) =>
    request<{ fact: FactRecord; reroute: null }>('/api/facts', {
      method: 'POST',
      body: JSON.stringify({
        action: 'supersede',
        factId,
        replacementPayload,
        provenance: { source: 'user_correction' },
        reasonCode,
        idempotencyKey: crypto.randomUUID(),
      }),
    }),
  expireFact: (factId: string) =>
    request<{ fact: FactRecord; reroute: RerouteRecord | null }>('/api/facts', {
      method: 'POST',
      body: JSON.stringify({
        action: 'expire',
        factId,
        reasonCode: 'NO_LONGER_CURRENT',
        idempotencyKey: crypto.randomUUID(),
      }),
    }),
  exportData: async () => {
    const res = await send('/api/account/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmation: true }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new ApiError(data?.error || 'The export could not be created.', res.status);
    }
    return res.blob();
  },
  deleteAccount: () =>
    request<{ status: 'DELETED'; completion_status: 'COMPLETE' }>(
      '/api/account/delete',
      {
        method: 'POST',
        body: JSON.stringify({ confirmation: 'DELETE MY ACCOUNT' }),
      }
    ),
};
