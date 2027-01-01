import { GraphVersion, RouteEngine, RoutingSnapshot, type Fact } from '@pathfinder/core';
import { describe, expect, it } from 'vitest';
import { DEMONSTRATION_SCENARIOS } from '../src/lib/demo-scenarios';

/** What a made-up person sees before confirming anything. */
function firstStep(id: string) {
  const scenario = DEMONSTRATION_SCENARIOS.find(item => item.id === id)!;
  const confirmed = (factId: string, payload: unknown) =>
    ({ id: factId, userId: 'u', payload, status: 'CONFIRMED', createdAt: new Date(0), provenanceHistory: [{ source: 'seed', confidence: 100 }] }) as unknown as Fact;
  const facts = [
    ...scenario.actions
      .filter(action => action.factStatus !== 'PROPOSED')
      .map(({ ref, title, description, actionStatus, routing }) =>
        confirmed(ref, { key: 'ACTION', value: { title, description, status: actionStatus, routing } })
      ),
    ...scenario.dependencies.map((link, index) =>
      confirmed(`link-${index}`, {
        key: 'DEPENDENCY',
        value: { sourceId: link.prerequisiteRef, targetId: link.dependentRef, type: 'BLOCKS' },
      })
    ),
  ];
  return RouteEngine.generateRoute(new RoutingSnapshot(id, new GraphVersion(id, facts), facts)).focusActionId;
}

describe('what a made-up person is told first', () => {
  it.each([
    ['SD-004', 'denial-review'],
    ['SD-005', 'schedule-conflict'],
  ])('%s opens on the step that matters', (id, expected) => {
    expect(firstStep(id)).toBe(expected);
  });

  it('uses words a reader would use', () => {
    const words = DEMONSTRATION_SCENARIOS.flatMap(scenario => [
      ...scenario.actions.map(action => `${action.title} ${action.description}`),
      ...(scenario.constraints ?? []).map(item => item.description),
      ...(scenario.blockers ?? []).map(item => item.description),
      ...(scenario.obligations ?? []).map(item => item.title),
      ...(scenario.deadlines ?? []).map(item => item.title),
    ]);
    for (const text of words) {
      expect(text).not.toMatch(/fictional|candidate Action|Proposed Fact|Confirmed|time-sensitive|optional/i);
    }
  });
});
