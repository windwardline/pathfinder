# PD-005: Plain Labels on Screen

**Status:** Approved by the owner  
**Date:** 2026-12-31  
**Scope:** The words a person reads for three defined terms

## Problem

Fresh readers of the site stumbled on "Focus Action", "Proposed Fact", and "Confirmed
Fact". The terms are exact, and the trust model needs them. A person looking for their
next step does not.

## Decision

| Defined term | On screen |
|---|---|
| Focus Action | Do this next |
| Proposed Fact | Check this |
| Confirmed Fact | You confirmed this |

- Sentences on screen follow the same plain wording, such as "Your Route uses only the
  ones you confirm."
- The glossary's definitions do not change. Code, the `/v1` API, and these documents
  keep the defined terms.
- Route, Fact, Today, Route History, and "Why it comes next." stay on screen as they are.

## Consequences

`apps/web/tests/plain-labels.test.ts` holds the three labels and fails when a defined
term returns to a screen or to an error message a person can see.

## Explicit Non-Decisions

- No trust rule, state, or API field changes.
- The names of the demonstration scenarios stay. They do not appear on screen.
