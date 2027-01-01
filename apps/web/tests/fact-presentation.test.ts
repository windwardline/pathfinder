import { describe, expect, it } from 'vitest';
import { buildFactCorrectionPayload, canLinkResolution } from '../src/lib/fact-presentation';
import type { FactPayload } from '../src/lib/client-api';

const actionId = '9f566f0c-4f1c-4cc0-9487-8806ce7e8ca4';

describe('Fact correction presentation', () => {
  const cases: Array<[FactPayload, string, 'title' | 'description']> = [
    [{ key: 'ACTION', value: { title: 'Old action', description: '', status: 'OPEN' } }, 'New action', 'title'],
    [{ key: 'GOAL', value: { title: 'Old goal', status: 'ACTIVE', priority: 50 } }, 'New goal', 'title'],
    [{ key: 'REQUIREMENT', value: { description: 'Old requirement', status: 'UNSATISFIED', hardness: 'HARD', targetActionId: actionId } }, 'New requirement', 'description'],
    [{ key: 'CONSTRAINT', value: { description: 'Old constraint', status: 'ACTIVE', constraintType: 'TIME', targetActionIds: [actionId] } }, 'New constraint', 'description'],
    [{ key: 'OBLIGATION', value: { title: 'Old obligation', status: 'ACTIVE', startAt: '2026-07-20T12:00:00.000Z' } }, 'New obligation', 'title'],
    [{ key: 'DEADLINE', value: { title: 'Old deadline', dueAt: '2026-07-20T12:00:00.000Z', severity: 'HIGH', targetActionId: actionId } }, 'New deadline', 'title'],
    [{ key: 'BLOCKER', value: { description: 'Old blocker', reasonCode: 'USER_CONFIRMED_BLOCKER', active: true, targetActionId: actionId } }, 'New blocker', 'description'],
  ];

  it.each(cases)('preserves %s structure while correcting its user-facing wording', (payload, correction, field) => {
    const updated = buildFactCorrectionPayload(payload, correction, 'Helpful context');
    expect(updated.key).toBe(payload.key);
    expect(updated.value[field]).toBe(correction);
    expect(updated.value.targetActionId).toBe(payload.value.targetActionId);
    expect(updated.value.targetActionIds).toEqual(payload.value.targetActionIds);
  });

  const resolver = '1b1e4b7e-6f0a-4f0e-9a53-1f3b8b0d7c11';
  const requirement: FactPayload = {
    key: 'REQUIREMENT',
    value: { description: 'A state ID', status: 'UNSATISFIED', hardness: 'HARD', targetActionId: actionId },
  };

  it('links, keeps, and clears the Action that resolves a Fact', () => {
    const linked = buildFactCorrectionPayload(requirement, 'A state ID', '', resolver);
    expect(linked.value.resolutionActionId).toBe(resolver);
    expect(buildFactCorrectionPayload(linked, 'A photo ID').value.resolutionActionId).toBe(resolver);
    expect(buildFactCorrectionPayload(linked, 'A state ID', '', '').value).not.toHaveProperty(
      'resolutionActionId'
    );
  });

  it('asks for a resolving Action only on Facts that would block without one', () => {
    expect(canLinkResolution(requirement)).toBe(true);
    expect(canLinkResolution({ ...requirement, value: { ...requirement.value, hardness: 'SOFT' } })).toBe(false);
    expect(canLinkResolution({ key: 'CONSTRAINT', value: { status: 'ACTIVE', targetActionIds: [actionId] } })).toBe(true);
    expect(canLinkResolution({ key: 'BLOCKER', value: { active: true, targetActionId: actionId } })).toBe(true);
    expect(canLinkResolution({ key: 'OBLIGATION', value: { status: 'ACTIVE', conflictActionIds: [actionId] } })).toBe(true);
    expect(canLinkResolution({ key: 'OBLIGATION', value: { status: 'ACTIVE' } })).toBe(false);
    expect(canLinkResolution({ key: 'ACTION', value: { status: 'OPEN' } })).toBe(false);
  });
});

describe('correcting a date', () => {
  it('moves an appointment and keeps its length', () => {
    const payload = {
      key: 'OBLIGATION' as const,
      value: { title: 'Officer', status: 'ACTIVE', startAt: '2027-01-08T15:00:00.000Z', endAt: '2027-01-08T16:00:00.000Z' },
    };
    const { value } = buildFactCorrectionPayload(payload, 'Officer', '', undefined, '2027-01-09T18:30:00.000Z');
    expect(value).toMatchObject({ startAt: '2027-01-09T18:30:00.000Z', endAt: '2027-01-09T19:30:00.000Z' });
  });
  it('moves a due date', () => {
    const payload = { key: 'DEADLINE' as const, value: { title: 'Form', dueAt: '2027-01-08T15:00:00.000Z', targetActionId: 'a' } };
    expect(buildFactCorrectionPayload(payload, 'Form', '', undefined, '2027-01-12T15:00:00.000Z').value.dueAt).toBe('2027-01-12T15:00:00.000Z');
  });
});
