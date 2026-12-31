import {
  FactStatus,
  GraphVersion,
  RouteEngine,
  RoutingSnapshot,
  type Fact,
  type RouteStep,
} from '@pathfinder/core';
import { DEMONSTRATION_SCENARIOS } from './demo-scenarios';

/** The open steps of the first demonstration scenario, ordered by the Route Engine. */
export function exampleRoute(): RouteStep[] {
  const scenario = DEMONSTRATION_SCENARIOS[0];
  const day = new Date(0);
  const fact = (id: string, payload: Fact['payload']): Fact => ({
    id,
    payload,
    status: FactStatus.Confirmed,
    createdAt: day,
    updatedAt: day,
    provenance: { source: 'demonstration' },
  });
  const facts = [
    ...scenario.actions.map(action =>
      fact(action.ref, {
        key: 'ACTION',
        value: {
          title: action.title,
          description: action.description,
          status: action.actionStatus,
        },
      })
    ),
    ...scenario.dependencies.map((link, index) =>
      fact(`link-${index}`, {
        key: 'DEPENDENCY',
        value: { sourceId: link.prerequisiteRef, targetId: link.dependentRef, type: 'BLOCKS' },
      })
    ),
  ];
  const graph = new GraphVersion('example', facts);
  return RouteEngine.generateRoute(new RoutingSnapshot('example', graph, facts)).steps.filter(
    step => step.status !== 'COMPLETED'
  );
}
