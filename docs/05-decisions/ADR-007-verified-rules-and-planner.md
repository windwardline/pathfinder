# ADR-007: Verified Rules and the Guide Planner

**Status:** Proposed; accepted when the owner merges it  
**Date:** 2026-12-31

## Context

The dependency-graph document describes Verified Rules, but none existed. The
Route Engine orders steps that all must happen. It cannot express "any one of
these papers will do", which is what breaks the circular identification
requirement.

## Decision

- Verified Rules are typed, versioned data in `packages/core/src/rules/`. Each
  has an identifier, jurisdiction, owner, effective dates, source, source
  edition, and the date it was checked.
- A pure planner reads a rulebook, a person's answers, and the date. It chooses
  which steps apply. A step counts only when it can be reached from papers the
  person holds, so steps can never wait on each other.
- The planner emits ordinary Actions, Dependencies, and at most one Deadline.
  The Route Engine remains the sole authority on order and the Focus Action.
- No AI takes part.
- An Action may carry a guide record beside its value: what to bring, cost,
  source, and the date checked. The engine passes it through and never reads it.
  It is server-owned; a client cannot set it.
- Provenance uses the `VERIFIED_RULE` source type. Its source reference is
  `<rulebook version>#<rule id>`. The unused `ruleId` column expects a UUID and
  stays empty.

### Amendment, 2026-12-31: more than one rulebook

- Each guide has its own rulebook and its own planner. A guide is named `va-id` or
  `va-food`, and every Fact it writes carries that name, so one guide never
  replaces another's steps.
- Every planner hands its steps to one shared function that writes the Facts.
- `RULEBOOKS` lists every rulebook. The weekly review reads them all, and fails
  when any one is empty.
- A step may carry a notice, which is shown before anything else in the step, and
  survives saving.
- When a person saves both guides, the Route Engine orders both sets of steps
  together, by the rules it already had.

## Alternatives Considered

### Teach the graph "any one of"

Rejected for now. It would change the graph, every stored snapshot, and every
explanation to serve one guide.

### Write a page for each case

Rejected. It repeats each rule in many places, so one missed edit gives wrong
advice.

## Consequences

Stored Routes, the engine version, and the rule-set version do not change. A
saved guide Route is a snapshot and does not rewrite itself when a rule changes.
