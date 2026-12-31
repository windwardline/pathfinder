import type { RuleSource, StepKey } from './types';

/** Marks a Fact written by a guide, so a later save can find and replace it. */
export interface GuideMarker {
  guide: 'va-id';
  /** Identifies the plan, so saving the same answers twice changes nothing. */
  planHash: string;
  ruleId: string;
}

/**
 * What a guide step tells the reader. It sits beside an Action's value and is
 * written only by the server. The Route Engine passes it through and never
 * reads it.
 */
export interface GuideRecord extends GuideMarker {
  stepKey: StepKey;
  rulebookVersion: string;
  why: string;
  bring: string[];
  goTo?: string;
  cost?: string;
  notes: string[];
  source: RuleSource;
}
