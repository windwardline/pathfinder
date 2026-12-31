import { addDays } from './dates';
import type { RuleMeta, Rulebook } from './types';

export const REVIEW_AFTER_DAYS = 90;

export function isOverdue(rule: { source: Pick<RuleMeta['source'], 'checkedOn'> }, today: string): boolean {
  return today > addDays(rule.source.checkedOn, REVIEW_AFTER_DAYS);
}

export function overdueRules(book: Rulebook, today: string): RuleMeta[] {
  return [...book.uses, ...book.steps].filter(rule => isOverdue(rule, today));
}

/** True only when all six questions have an answer, the official sources read for it, and a date. */
export function launchReady(book: Rulebook): boolean {
  const ids = new Set(book.confirmations.map(item => item.id));
  return (
    ids.size === 6 &&
    book.confirmations.every(
      item =>
        Boolean(item.answer?.trim()) &&
        item.sources.length > 0 &&
        /^\d{4}-\d{2}-\d{2}$/.test(item.answeredOn ?? '')
    )
  );
}

export interface ReviewReport {
  checked: number;
  overdue: string[];
  exitCode: 0 | 1;
}

/** A report that read no rules fails: it proved nothing. */
export function reviewReport(book: Rulebook, today: string): ReviewReport {
  const checked = book.uses.length + book.steps.length;
  const overdue = overdueRules(book, today).map(
    rule => `${rule.id} (checked ${rule.source.checkedOn})`
  );
  return { checked, overdue, exitCode: checked === 0 || overdue.length > 0 ? 1 : 0 };
}
