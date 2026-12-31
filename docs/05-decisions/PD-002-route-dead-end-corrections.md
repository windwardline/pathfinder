# PD-002: Route Dead-End Corrections

**Status:** Proposed; approved when the owner merges it  
**Date:** 2026-12-30  
**Scope:** Fact confirmation, Today, Route, and Action completion

## Problem

Five defects could mislead a person about what comes next:

1. A Requirement, Constraint, or Blocker extracted from a document named the
   Action it held back and nothing that resolved it. Completing the obvious
   Action left the other blocked.
2. A Confirmed Obligation that changed no step appeared on neither Today nor
   Route.
3. A deadline explanation named the UTC date, which is the wrong day for much
   of a United States evening.
4. A mistaken completion could not be withdrawn.
5. Correcting an Action that another Fact named was refused, because the
   correction has a new id.

## Decision

- When confirming or correcting a Fact that blocks an Action, the user may name
  the Confirmed Action that takes care of it. The link is the user's statement.
  AI does not suggest it, and extraction still omits it.
- Changing what a blocked step waits on publishes a Reroute, so the Route never
  shows the old reason.
- A blocked step that no Action resolves says so and links to Facts.
- Today lists Confirmed active Obligations for today and the next seven local
  days.
  Route lists all that have not passed. They are commitments beside the Route,
  not steps, and do not change its order.
- Explanations do not name a deadline date. The step carries the exact time and
  the browser shows it in the reader's time zone.
- Correcting an Action or Goal keeps every link to it, including links from
  Facts still awaiting review.
- Correcting an Action never changes whether it is complete, including when it
  was completed while the correction awaited review.
- A completed Action may be reopened. Reopening records its own event,
  Provenance, and Reroute; the completion stays in history.

## Consequences

Sequencing rules are unchanged, so the engine and rule-set versions stand. The
deadline sentence changes for past Route Versions as well, because explanations
are rebuilt from the stored snapshot; order, Focus Action, and reason codes do
not.

A resolving Action may itself be blocked. The Route then shows both steps and
what each waits on. Links that would make Actions wait on each other are refused.

The release before this one cannot follow links to a corrected Action, so it must
not be restored once such a correction exists. See the rollback procedure in the
operational runbook.

## Explicit Non-Decisions

- Alternative documents ("any one of these") and circular identification
  requirements remain unsupported.
- No reminders or notifications are added.
