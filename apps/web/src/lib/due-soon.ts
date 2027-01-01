import type { RouteStep } from './client-api';

const TWO_WEEKS = 14 * 24 * 60 * 60_000;

/** Open steps due within two weeks, or already past due, soonest first. Today shows the Focus Action's own date. */
export function dueSoon(steps: RouteStep[], now: Date): RouteStep[] {
  const due = (step: RouteStep) => Date.parse(step.deadline!);
  return steps
    .filter(
      step =>
        step.deadline &&
        (step.status === 'UPCOMING' || step.status === 'BLOCKED') &&
        due(step) - now.getTime() <= TWO_WEEKS
    )
    .sort((a, b) => due(a) - due(b));
}
