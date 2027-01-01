import type { GuideId, RuleSource } from './types';

/** Marks a Fact written by a guide, so a later save can find and replace it. */
export interface GuideMarker {
  guide: GuideId;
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
  stepKey: string;
  rulebookVersion: string;
  why: string;
  bring: string[];
  goTo?: string;
  cost?: string;
  notes: string[];
  /** What to do or say there, in order. */
  todo?: string[];
  /** What is worth telling the worker, if it is true. */
  tell?: string[];
  /** Where to find the office. */
  link?: { label: string; url: string };
  /** The official form the step asks for. */
  form?: { label: string; url: string };
  /** Read before acting on the step, so it is shown first. */
  notice?: string;
  /** What the step opens beyond this route. */
  alsoUnlocks?: string;
  source: RuleSource;
}
