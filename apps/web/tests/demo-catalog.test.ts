import { describe, expect, it } from 'vitest';
import { DEMONSTRATION_SCENARIO_CATALOG, FIRST_PEOPLE } from '../src/lib/demo-scenario-catalog';
import { DEMONSTRATION_SCENARIOS } from '../src/lib/demo-scenarios';

describe('the made-up people', () => {
  it('has one for each seeded scenario', () => {
    expect(DEMONSTRATION_SCENARIO_CATALOG.map(person => person.id)).toEqual(
      DEMONSTRATION_SCENARIOS.map(scenario => scenario.id)
    );
  });

  it('describes a person’s situation, not a test', () => {
    for (const { title, about } of DEMONSTRATION_SCENARIO_CATALOG) {
      expect(`${title} ${about}`).not.toMatch(
        /scenario|demonstrat|determin|reason code|constraint|obligation|blocker|prerequisite|first-time user/i
      );
    }
  });

  it('offers a new reader a short list', () => {
    expect(FIRST_PEOPLE.map(person => person.id)).toEqual(['SD-001', 'SD-003', 'SD-004', 'SD-006']);
  });
});
