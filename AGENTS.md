# Pathfinder — operating contract

Operating contract for AI work in this repo; the global `~/AGENTS.md` still applies. Work here follows the CONVERGE cycle and delivery discipline in `FLEET.md` (windwardline/windwardline) — find → refute → verify yourself → fix → re-rank → test → update → report; enumerate the gates rather than counting them, stage explicit paths, validate before mutating, preserve standing claims, derive populations rather than curating them, and never let a harness failure read as the subject refusing. `FLEET.md` governs where it and this summary differ. Pathfinder builds and continuously updates a user's Reentry Route — what comes next, why, and what it unlocks. Live at pathfinder.windwardline.com. Private and proprietary.

## Workspace

pnpm + turbo monorepo: `apps/web` (Next.js 16 + Auth.js) and `packages/core` (`@pathfinder/core`: db, domain, graph, history, routing). Postgres is hosted on Neon but the client is `drizzle-orm/postgres-js` with `{ prepare: false }` — not Neon serverless. Migrations want the unpooled URL (`POSTGRES_URL_NON_POOLING`). `apps/web` carries its own AGENTS.md (the Next.js version stanza).

## Commands

Root: `pnpm dev` · `build` · `lint` · `typecheck` · `test` (scripts tests, then turbo fan-out). Scoped: `pnpm --filter web <script>` and `pnpm --filter @pathfinder/core <script>`. E2E: `pnpm --filter web exec playwright install --with-deps chromium webkit`, then `pnpm --filter web test:e2e`. Docs gate: `python3 scripts/validate_documentation.py`. Live-model evals: `wl-secret groq-api-key=GROQ_API_KEY -- pnpm --filter web eval`.

## Gates — the workflows this repo runs

`ci.yml`: docs validation → db:migrate (Postgres service) → lint → typecheck → test → e2e → build. Its browser install runs through `scripts/retry-with-timeout.sh`: three attempts capped at four minutes each, with `dpkg` repaired between them, inside a 20-minute job. A slow apt mirror once held one attempt for the whole job (2026-11-23); `scripts/retry-with-timeout-test.sh` covers the hung case and ends on a mutation that removes the cap. The cut-off attempt's `sudo apt-get` runs in its own session, outside `timeout`'s reach, and once held the dpkg lock past the repair (2026-11-30); `scripts/end-orphaned-apt.sh` ends it, TERM then KILL, before `dpkg --configure -a`, and its test ends on a mutation that removes the kill. `security.yml`: Semgrep, CodeQL, Secret scan, and License policy run on PRs, pushes, and the weekly cron. Dependency scan runs on PRs, pushes, and both the weekly and daily crons. Headers live runs after pushes and on both crons, never on PRs; it asserts the seven production headers applied by `apps/web/vercel.json` and contract-tested by `apps/web/tests/security-headers.test.ts`. The required `Secret scan` check also executes the pinned `verify-action-pins` step, so a mutable third-party `uses:` ref or a SHA/tag-comment mismatch blocks under `Secret scan`. `documentation.yml`: the docs validator on every PR, with no path filter. `production-health.yml`: production `/api/health` every 15 minutes. `recovery-drill.yml`: weekly backup/restore/deletion-ledger drill. `extraction-model.yml`: asks production daily, through `/api/health/extraction`, whether Groq still serves the extraction model. `production-alert.yml`: opens an issue when health, drill or the extraction model fails.

`apps/web/vercel.json` carries an `ignoreCommand` running `scripts/vercel-ignore-build.sh`, which exits 0 to skip a deployment and 1 to build it. Vercel bills Build CPU Minutes per deployment and the charge is dominated by fixed per-deploy overhead — container provision, install, upload — not by the build step, which runs in 21-31s here; a month of deploys billed roughly 8 CPU-minutes each. Skipping a commit that changes nothing deployable therefore saves the whole deploy, while making a fast build faster saves almost nothing. The predicate is one-sided on purpose: it skips only when EVERY changed path is `docs/`, `.github/`, `infrastructure/`, `artifacts/`, `tools/`, or `*.md`, and a deployable path, an unreadable diff, a missing parent commit, or an empty file list all build. A wrong skip ships stale code and is invisible; a wrong build costs a fraction of a cent. `scripts/vercel-ignore-build-test.sh` runs ten cases against real git repositories and ends by deleting the catch-all that marks unknown paths deployable, confirming the deletion landed, and proving the mutant then skips a source change. `neon-branch-cleanup.yml`: deletes a branch's Neon preview database when the branch is deleted after merge, and sweeps weekly for any it missed. Neon's Vercel integration removes a `preview/<git-branch>` database only when the Vercel *deployment* is removed — six months by default — so merging a pull request and deleting the git branch leaves the database billing at about $1.50/month; this repo reached 93 branches and $79.60 of an $81.78 invoice that way (2026-09-03), against $2.18 of real compute and storage. It runs on `delete`, not a pull request event: GitHub has blocked `pull_request_target` on public repositories by default since 2026-12-02, which made the original trigger fail at startup, and a Dependabot-authored `pull_request` run reads only Dependabot secrets. A branch Dependabot deletes itself is skipped with a notice and left to the weekly sweep. It never checks out or executes pull request code. It needs the `NEON_API_KEY` secret and the `NEON_PROJECT_ID` variable, exits 78 with one but not the other, and gates nothing. `scripts/neon_branches.py` is the same logic as a local tool, dry-run by default.

`claude-review.yml` runs an advisory review on every eligible same-repo PR event when `github.event.pull_request.user.login` — the PR author, stable across manual reruns — is not `dependabot[bot]` and `github.base_ref` equals `github.event.repository.default_branch`. Its `Review finished` job always reports and is a required check, so a merge waits for the review to end; read the review before arming auto-merge. It deliberately calls the fleet reusable at `@main`, so one merge updates every repo. The review activates only with `CLAUDE_CODE_OAUTH_TOKEN`; fork and missing-secret events skip. Reviews bill the owner's Claude subscription, not Console credits.

`dependabot-auto-merge.yml` is byte-identical fleet-wide. It merges nothing itself; it arms GitHub's native auto-merge on same-repo Dependabot PRs, leaving `main-requires-green-ci` as the merge gate. It holds for a human on a major bump, a release that changed maintainers, a 0.x minor or 0.0.x patch, a `no-automerge` label, a base branch with no merge gate, empty or unverifiable Dependabot metadata, and, as a distinct case, an unrecognised update type. A merge-gate hold can occur before the lane reaches deferred-major labeling. A hold withdraws any auto-merge armed earlier because a rebase can make a PR non-compliant.

Dependabot groups npm production dependencies as `production-dependencies`, npm development dependencies as `development-dependencies`, and GitHub Actions as `github-actions`. `fetch-metadata` reports the highest semver change across the entire grouped PR; one held member holds the group, and arm/hold is per grouped PR rather than per dependency. The lane mints a GitHub App token from the `FLEET_AUTOMERGE_APP_ID` and `FLEET_AUTOMERGE_PRIVATE_KEY` **Dependabot** secrets. Actions secrets are unreadable in a Dependabot-triggered run; without the Dependabot secrets it degrades to `GITHUB_TOKEN`, whose merge fires no push workflows. The run summary names the credential used. The job id carries no `name:`, so the check renders exactly `dependabot-auto-merge`; it must never become a required check.

## Laws

- The magic-link flow is scanner-hardened: `apps/web/src/lib/magic-link.ts` rewrites emailed URLs to an inert `/verify` landing page and tokens consume atomically. `sendVerificationRequest` must live inside the `Resend({...})` call in `apps/web/src/auth.ts` — assigned afterward it is silently discarded.
- `/verify` continues through a native `<form method="GET" action="/api/auth/callback/resend">`. A Server Action calling `redirect()` there breaks sign-in outright: Next.js resolves that redirect on the server, so the callback spends the single-use token while the `Set-Cookie` it earns never reaches the browser, and the person lands back on `/signin` with nothing left to retry. Every route that mints a cookie must be reached by a real browser navigation. `apps/web/tests/e2e/magic-link-signin.spec.ts` holds this.
- Change the extraction prompt, model or token limit only with the evals green (`apps/web/evals`). A failure seen in production becomes a case there. The Groq key allows 100 requests a day, shared with production here and in thats-extra; a round spends five, so run one round at a time. On 2026-12-25 repeated rounds spent the day's allowance and took live extraction down. Times in a document are the reader's local time: the browser sends its zone and `apps/web/src/lib/document-time.ts` resolves it, never the model.
- `AUTH_URL` must be origin-only; a path segment moves every auth route.
- `pnpm-workspace.yaml` is a policy file: 7-day dependency quarantine (`minimumReleaseAge`), `blockExoticSubdeps`, pinned overrides plus `patches/`. A new dependency can legitimately fail install on age — wait or justify an exclude; don't fight it. `trustPolicy: no-downgrade` was retired 2026-08-10: it blocked every dependency update, security ones included, while CI stayed green, because `--frozen-lockfile` never re-evaluates trust. 49 of 564 locked packages fail it — react, react-dom, esbuild and its 26 platform binaries among them. The file's foot carries the full measurement, and the Semgrep rule that wants it back is suppressed inline at the file head, not repo-wide.
- Tests live in `apps/web/tests` and `packages/core/tests`. The root `/tests` subdirs are `.gitkeep` placeholders the docs validator asserts — leave them.
- Vercel runs `db:migrate` on production deploys only (`apps/web/vercel.json` gates on `VERCEL_ENV`).
- `docs/` (twelve numbered dirs) is canonical and CI-enforced: a change touching documented behavior updates docs in the same PR or `documentation.yml` fails.

## Declared gates

The machine-readable gate set. `scripts/fleet-conformance.sh` requires this block
and the workspace done-gate hook runs every `gate:` line before a session may
finish, so what runs is what is written here rather than what a hook guessed from
`package.json`. Each key states its own boundary: `gate:` runs at session end and
must be local and quick; `release:` runs before a pull request and may be slow;
`cadence:` is scheduled or needs the live machine and is run by neither.

```fleet-gates
gate: python3 scripts/validate_documentation.py
gate: pnpm lint
gate: pnpm typecheck
gate: pnpm test
gate: pnpm build
gate: bash scripts/vercel-ignore-build-test.sh
gate: bash scripts/retry-with-timeout-test.sh
gate: bash scripts/end-orphaned-apt-test.sh
release: pnpm --filter web test:e2e
release: wl-secret groq-api-key=GROQ_API_KEY -- pnpm --filter web eval
```
