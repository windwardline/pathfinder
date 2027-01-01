import { addDays } from './dates';
import type { RuleMeta, RuleSet } from './types';

export const REVIEW_AFTER_DAYS = 90;

export function isOverdue(rule: { source: Pick<RuleMeta['source'], 'checkedOn'> }, today: string): boolean {
  return today > addDays(rule.source.checkedOn, REVIEW_AFTER_DAYS);
}

export function overdueRules(book: RuleSet, today: string): RuleMeta[] {
  return [...book.uses, ...book.steps].filter(rule =>
    [rule.source, ...(rule.also ?? [])].some(source => isOverdue({ source }, today))
  );
}

/** True only when every question has an answer, the official sources read for it, and a date. */
export function launchReady(book: RuleSet): boolean {
  const ids = new Set(book.confirmations.map(item => item.id));
  return (
    book.mustSettle.length > 0 &&
    book.mustSettle.every(id => ids.has(id)) &&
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
export function reviewReport(book: RuleSet, today: string): ReviewReport {
  const checked = book.uses.length + book.steps.length;
  const overdue = overdueRules(book, today).map(
    rule => `${rule.id} (checked ${rule.source.checkedOn})`
  );
  return { checked, overdue, exitCode: checked === 0 || overdue.length > 0 ? 1 : 0 };
}

/** Reviews every rulebook. One that is empty or overdue fails them all, and so does reading none. */
export function reviewAll(books: RuleSet[], today: string) {
  const reports = books.map(book => ({ version: book.version, ...reviewReport(book, today) }));
  const failed = reports.length === 0 || reports.some(report => report.exitCode === 1);
  return { reports, exitCode: failed ? (1 as const) : (0 as const) };
}
