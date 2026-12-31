import type { Fact } from '@pathfinder/core';

/** Every payload field that holds another Fact's id. */
const REFERENCE_FIELDS = [
  'goalId',
  'sourceId',
  'targetId',
  'targetActionId',
  'targetActionIds',
  'conflictActionIds',
  'resolutionActionId',
];

/**
 * Points a payload's links at the current version of each Fact. A correction
 * is a new Fact with a new id, and stored Facts are never rewritten, so links
 * are resolved when read. `corrections` maps a superseded id to its replacement.
 */
export function followCorrections(
  payload: Fact['payload'],
  corrections: ReadonlyMap<string, string>
): Fact['payload'] {
  if (!payload.value || typeof payload.value !== 'object') return payload;
  const value = { ...payload.value };
  for (const field of REFERENCE_FIELDS) {
    const link = value[field];
    if (typeof link === 'string') value[field] = currentId(link, corrections);
    else if (Array.isArray(link)) value[field] = link.map(id => currentId(id, corrections));
  }
  return { ...payload, value };
}

/** The ids of the Facts a payload points at. */
export function referencedIds(payload: Fact['payload']): string[] {
  if (!payload.value || typeof payload.value !== 'object') return [];
  return REFERENCE_FIELDS.flatMap(field => payload.value[field] ?? []);
}

function currentId(id: string, corrections: ReadonlyMap<string, string>): string {
  const visited = new Set<string>();
  let current = id;
  while (!visited.has(current)) {
    visited.add(current);
    current = corrections.get(current) ?? current;
  }
  return current;
}
