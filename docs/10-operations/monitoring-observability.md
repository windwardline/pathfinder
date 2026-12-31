
# Monitoring & Observability

**Version:** 1.0
**Status:** Canonical Operations Specification

## Purpose

This specification defines how Pathfinder Release 1 is monitored in production to verify health, determinism, reliability, privacy, and security without exposing sensitive user information.

## Observability Principles

- Observe product behavior, not user behavior.
- Structured telemetry over free-form logs.
- Protect user privacy through data minimization.
- Detect trust-boundary violations early.
- Every production issue should be diagnosable from telemetry.

## Telemetry Pillars

### Metrics

Capture:

- Route generation count
- Route generation latency
- Reroute latency
- Graph build latency
- Fact confirmation rate
- Failed confirmations
- Authentication success/failure
- Authorization failures
- API error rates
- Background job success/failure

### Structured Logging

Every log entry should include:

- timestamp
- correlation_id
- request_id
- service
- operation
- severity
- outcome

Never log raw sensitive document content, secrets, or unnecessary personal data.

A caught error is logged through `apps/web/src/lib/log-failure.ts`, which keeps
its name, code, status, causes, and where it happened. A database error's own message carries
the query's values, so the message is never logged. `log-failure.test.ts` fails if
server code logs a caught error any other way.

### Tracing

Distributed tracing should cover:

- Fact confirmation
- Graph generation
- Route generation
- Reroute generation
- Explanation generation
- API request lifecycle

## Health Checks

Services expose health endpoints verifying:

- application availability
- database connectivity
- dependency availability
- configuration validity
- Route Engine readiness

Route Engine readiness must execute the real deterministic graph and routing
path against an embedded, non-user canary. A hard-coded readiness flag is not
sufficient.

Health checks must not expose sensitive internals.

## Alerts

Critical alerts:

- Route generation failures
- Non-deterministic routing detection
- Cross-user authorization failure
- Provenance integrity failure
- Route publication failure
- Graph publication failure
- Backup failure
- Excessive API error rate

## Dashboards

Recommended dashboards:

- Application health
- Route Engine
- API performance
- Security events
- Background processing
- Release health

## Privacy

Telemetry must:

- minimize identifiers
- redact sensitive values
- respect retention policy
- support audit investigations without unnecessary personal data

## Incident Correlation

All operational events should support correlation through request and correlation identifiers.

## Operational Verification

Following deployment verify:

1. Health endpoints
2. Metrics ingestion
3. Alert delivery
4. Route generation
5. Reroute generation
6. Seeded demonstration scenario

## Automated Release 1 Health Verification

`.github/workflows/production-health.yml` has two scopes. The quick one (`app`) loads
the sign-in page every fifteen minutes, started by the health timer in
windwardline/ops. The full one calls the public health endpoint on GitHub's own
schedule, which asks for four runs an hour and got one every 3.5 to 7.5 hours in
December 2026, and on a manual run. Only the full one reaches the database: each
call keeps Neon awake for about five minutes, so running it every fifteen would cost
six to seven dollars a month. A database fault can therefore go unseen for hours.

The full check fails unless the
application, database, configuration, and Route Engine checks are all ready.
In both scopes a first miss is retried once after a short delay before the run fails —
serverless-Postgres cold-start connect latency produced three false alarms in
44 hours (2026-08-06/07), and each failed run opens an alert issue. The first
miss is logged at warning severity so flakes stay visible without alerting.

`scripts/verify_production_health.mjs` emits one structured, privacy-safe JSON
event per attempt containing only operational status, latency, versions, and
the endpoint's correlation identifier. It does not send user identifiers, Fact
values, Route content, or document content.

The workflow failure is the automation boundary. Notification services such as
Zapier may subscribe to failed workflow runs, but must not receive Pathfinder
user data or production credentials.

`apps/web/src/lib/telemetry.ts` emits an enumerated JSON contract for Route
generation, Fact mutation, Action completion, and magic-link delivery. The
contract accepts operational categories and timings only; it has no fields for
user identifiers, email addresses, Fact values, Route content, or documents.
Inbound correlation headers are accepted only when they are opaque UUIDs.

Magic-link delivery emits `rejected` for a suppressed recipient, and that is
the one sign-in failure that would otherwise look like a success. Resend
accepts a send to a suppressed address, records it as `suppressed`, delivers
nothing, and answers 2xx — so a handler reading the HTTP status reports the
link sent while the reader waits for mail that cannot arrive. The address is
checked against `GET /suppressions/:email` (`apps/web/src/lib/suppression.ts`)
and `/signin` names the cause rather than offering a retry that can never work.

**Enforcement is at the sign-in action, not the send, and that is structural.**
`@auth/core`'s `send-token` builds the `sendVerificationRequest` promise and
then awaits a hash before `Promise.all` attaches a handler to it. A rejection
raised inside that window is an unhandled rejection, which Node ends the
process for by default — and a suppression lookup answers fast enough to land
there routinely rather than rarely. The action runs before Auth.js is involved
and needs no throw. `sendVerificationRequest` therefore only *observes*: if a
suppressed address reaches it, the action-level gate was bypassed, and the
`rejected` event is the only way that gap is visible.

That lookup fails **open**: if it cannot complete, the send proceeds and a
`rejected` event is emitted with `severity: warning`. Failing closed would turn
a transient Resend fault into a total sign-in outage, which is worse than the
defect being closed — the check makes an invisible failure visible, it is not
an authorization gate. A run of those warnings means the guard is blind, not
that recipients are blocked. Account-wide suppressions are swept weekly by
`ops/resend-health.py`, which is the backstop for any address that never
reaches this path.

`.github/workflows/extraction-model.yml` calls `/api/health/extraction` once a
day. The endpoint looks the configured model up at Groq, spends no tokens, and
answers 503 with a reason when the model is gone, the key is rejected or Groq
cannot be reached. It is separate from `/api/health` because extraction is
optional: a provider fault must not report Pathfinder as down.

`.github/workflows/production-alert.yml` converts a failed Production health,
Recovery drill, Extraction model or Rules review run into a labeled GitHub issue, updating the existing open
alert instead of creating notification noise. The issue contains only the
run title, commit, run link, and detection time; quick and full health failures
keep separate issues. Zapier may subscribe to
the `production-alert` label when an additional delivery channel is useful.

## Traceability

Supports:

- deployment-strategy.md
- release-management.md
- privacy-security-specification.md
- testing-strategy.md
- ADR-002
- ADR-003
- ADR-004

## Definition of Done

Monitoring and observability are complete when production health, Route determinism, trust boundaries, and operational reliability can be verified through structured metrics, logs, traces, dashboards, and alerts without compromising user privacy.
