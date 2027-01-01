
# Operational Runbook

**Version:** 1.0
**Status:** Canonical Operations Specification

## Purpose

This runbook defines the routine operational procedures for Pathfinder Release 1. It provides the standard operating guidance for deployment verification, production health, incident triage, maintenance, rollback, recovery, and operational validation while preserving the Version 2 Design Freeze.

## Operating Principles

- Protect users before restoring features.
- Preserve Route determinism and the Confirmed Fact trust boundary.
- Follow documented procedures rather than ad hoc actions.
- Record operational actions that affect production.
- Escalate uncertainty rather than improvising architectural changes.

## Daily Operations

Operators should verify:

- Service health
- Authentication and authorization
- Route generation
- Reroute generation
- Monitoring dashboards
- Backup status
- Scheduled jobs
- Alert queues

## Deployment Checklist

Before deployment:

1. Confirm approved release.
2. Verify CI and release gates.
3. Confirm migration readiness.
4. Notify stakeholders when required.

After deployment:

1. Verify health endpoints.
2. Execute seeded demonstration scenarios.
3. Confirm Route generation.
4. Confirm Reroute generation.
5. Review dashboards and alerts.
6. Record deployment outcome.

## Routine Maintenance

- Review operational alerts.
- Verify backup completion.
- Review audit logs.
- Verify scheduled recovery tests.
- Remove expired operational credentials in accordance with policy.
- Confirm documentation remains current.

## Virginia ID Guide

### Launch

1. Check that each of the six questions in `confirmations` in
   `packages/core/src/rules/virginia-id.ts` has an answer, its official sources,
   and a date. Mark a question `guide` when no source settles it, and make sure
   no rule relies on it. An answer from DMV, (804) 497-7100, or the state vital
   records office, (804) 662-6200, is better than either.
2. Where an answer changes a rule, change its expected cases first, then the rule.
3. Have someone who has been through Virginia reentry use the preview. If no one
   could be found, say so in the launch note.
4. Set `ID_GUIDE` to `on` in Vercel production and redeploy. With an answer
   missing, the guide stays hidden whatever the setting.
5. Check the signed-out page and one save on the live site.

To hide the guide, remove `ID_GUIDE` and redeploy. Saved Routes keep working.

## Virginia Food Guide

### Launch

1. Read the notice in `apps/web/src/lib/food/copy.ts` once more against the form's
   questions 4 and 5. It is in every route.
2. Check that both questions in `confirmations` in
   `packages/core/src/rules/virginia-food.ts` still stand.
3. Set `FOOD_GUIDE` to `on` in Vercel production and redeploy. This is the owner's
   step.
4. Check the signed-out page and one save on the live site.

To hide the guide, remove `FOOD_GUIDE` and redeploy. Saved Routes keep working.

Benefit rules change more often than ID rules. Recheck early when the state posts a
new manual transmittal, each October, and before March 1, 2027, when Medicaid's work
rule starts.

## Recheck Guide Rules Every 90 Days

`rules-review.yml` runs each Monday and opens a `production-alert` issue when a
rule is past its review date. Open the source each named rule links to, compare
it with the rule, correct what changed, and set `checkedOn` to today. A rule that
lists more sources under `also` is due when any of them is. Both rulebooks
are read. Raise the rulebook version when a rule changes. Never move a date without reading the source.
Run the check by hand with `pnpm --filter @pathfinder/core rules:review`.

## Incident Triage

1. Identify severity.
2. Determine user impact.
3. Contain if necessary.
4. Preserve evidence.
5. Escalate according to the Incident Response specification.
6. Verify recovery before closure.

## Rollback Procedure

Rollback only after confirming:

- Release impact
- Recovery path
- Migration compatibility

Roll forward, not back, past the release that introduced PD-002. Earlier releases
cannot follow links to a corrected Action, so a person who has one can no longer
confirm Facts or complete Actions. Their published Route stays readable.

After rollback:

- Verify Route determinism.
- Verify immutable Route Versions remain intact.
- Verify Provenance integrity.
- Verify monitoring health.

## Recovery Checklist

Following restoration:

- Validate ownership boundaries.
- Validate authentication.
- Validate Route generation.
- Execute Golden Route Fixtures appropriate to the recovery scope.
- Execute acceptance verification.
- Review operational logs.

## Scheduled Operational Reviews

Review regularly:

- Open incidents
- Release cadence
- Monitoring effectiveness
- Backup success
- Recovery exercise results
- Documentation consistency

## Escalation

Immediately escalate:

- Cross-user data exposure
- Route non-determinism
- Provenance integrity failures
- AI trust-boundary violations
- Published Route corruption

## Operational Records

Maintain records for:

- Deployments
- Rollbacks
- Recovery exercises
- Incidents
- Release approvals
- Operational exceptions

## Traceability

Supports:

- deployment-strategy.md
- release-management.md
- monitoring-observability.md
- incident-response.md
- backup-recovery.md
- testing-strategy.md
- definition-of-done.md

## Definition of Done

The operational runbook is complete when routine production operations, deployments, maintenance, incident handling, rollback, recovery, and verification can be performed consistently while preserving Route determinism, Provenance integrity, user ownership, and the Version 2 Design Freeze.
