const WALL_TIME =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

/** How far `timeZone` runs ahead of UTC at an instant, in milliseconds. */
function zoneOffset(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find(part => part.type === type)?.value);
  return (
    Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second')) -
    instant
  );
}

/**
 * A letter that says "9:30 AM" means 9:30 where its reader is, so the time is
 * read in the reader's zone and any zone the model attached is dropped. A value
 * that is not a real date comes back unchanged, for validation to reject.
 */
export function documentTimeToInstant(
  value: unknown,
  timeZone: string,
  dayEdge: 'start' | 'end' = 'start'
): unknown {
  const match = typeof value === 'string' ? WALL_TIME.exec(value.trim()) : null;
  if (!match) return value;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const [hour, minute] = match[4]
    ? [Number(match[4]), Number(match[5])]
    : dayEdge === 'end'
      ? [23, 59]
      : [0, 0];
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  const check = new Date(wall);
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day || hour > 23 || minute > 59) {
    return value;
  }
  // The second pass settles times next to a daylight-saving change.
  const guess = wall - zoneOffset(wall, timeZone);
  return new Date(wall - zoneOffset(guess, timeZone)).toISOString();
}

/** Resolves the time fields of raw model output, before it is validated. */
export function resolveDocumentTimes(output: unknown, timeZone: string): unknown {
  const facts = (output as { facts?: unknown } | null)?.facts;
  if (!Array.isArray(facts)) return output;
  return {
    ...(output as object),
    facts: facts.map(fact => {
      if (typeof fact !== 'object' || fact === null) return fact;
      const resolved: Record<string, unknown> = { ...fact };
      if ('startAt' in resolved) resolved.startAt = documentTimeToInstant(resolved.startAt, timeZone);
      if ('endAt' in resolved) resolved.endAt = documentTimeToInstant(resolved.endAt, timeZone, 'end');
      if ('dueAt' in resolved) resolved.dueAt = documentTimeToInstant(resolved.dueAt, timeZone, 'end');
      return resolved;
    }),
  };
}
