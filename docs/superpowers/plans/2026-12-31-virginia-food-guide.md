# Virginia Food Guide Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A public page that turns six short answers into an ordered route to SNAP and Medicaid in Virginia, with optional saving beside an ID route.

**Architecture:** A second rulebook, `va-food/2027.1`, with a small pure planner. The plumbing the two guides share (writing Facts, saving, review dates, browser storage, return paths) stops assuming one guide first. The Route Engine is unchanged and alone orders the steps.

**Tech Stack:** TypeScript, Next.js 16.5 server actions, React 19, Zod 4, Drizzle on Postgres, Vitest, Playwright. No new dependencies.

**Spec:** [2026-12-31-virginia-food-guide-design.md](../specs/2026-12-31-virginia-food-guide-design.md)

**Method:** Built in one session, one commit per task, then one fresh review of the whole branch. The owner asked for this work to go ahead without approvals at each step; only turning on `FOOD_GUIDE` in production waits for the owner.

## Global Constraints

- The ID guide's behavior does not change. Its existing tests pass without edits.
- Never ask for a name, amount, offense, supervision status, health, or age.
- No database call, no logged answer, and no answer in the address bar before saving.
- The planner picks steps. The Route Engine orders them. No engine change, no migration, no AI.
- Every step shows its source and the date it was checked. The notice is in every route, before and after saving.
- No copy tells the reader that they will or will not qualify.
- The form works without JavaScript. Controls are at least 44px at phone width.
- `apps/web/AGENTS.md` applies: read the bundled Next.js docs before writing Next code.
- Test only against a local database. `.env.local` points at production.

## Review Focus

Each has a test in the task named.

1. Someone still inside posts leftover answers about money or papers: they are dropped, not sent back or saved (Task 4).
2. A person saves one guide, then the other: the first route's steps, order among themselves, and finished marks are untouched (Task 5).
3. Signing out on a shared computer erases answers from both guides (Task 2).
4. A step saved before this change, with no notice field, still displays (Task 2).
5. The food guide is hidden while the ID guide is open: no page, sitemap entry, home page or privacy text mentions it (Task 6).

---

### Task 1: Rules and Facts stop assuming one guide

**Files:** modify `packages/core/src/rules/{types,guide-record,plan-route,review,check-review,virginia-id}.ts`; create `packages/core/src/rules/rulebooks.ts`; test `packages/core/tests/rulebooks.test.ts`.

**Produces:**
- `type GuideId = 'va-id' | 'va-food'`
- `interface RuleSet { version: string; uses: RuleMeta[]; steps: RuleMeta[]; mustSettle: number[]; confirmations: Confirmation[] }`; `Rulebook` extends it
- `stepsToFacts(guide: GuideId, drafts: StepDraft[], options: PlanFactOptions & { deadline?: DeadlineDraft }): Fact[]`, where `StepDraft = { key: string; ruleId: string; source: RuleSource; text: StepText; dependsOn: string[]; officeFirst: boolean }`
- `StepText` and `GuideRecord` gain optional `notice?: string` and `alsoUnlocks?: string`
- `RULEBOOKS: RuleSet[]` and `reviewAll(books: RuleSet[], today: string): { reports: (ReviewReport & { version: string })[]; exitCode: 0 | 1 }`

- [ ] Write failing tests: `launchReady` accepts `settledBy: 'guide'` with an answer, rejects an empty answer, and rejects a missing question named in `mustSettle`; `reviewAll` fails when any one book is empty, when any rule is overdue, and when given no books.
- [ ] Implement. `planToFacts` keeps its signature and calls `stepsToFacts('va-id', ...)`.
- [ ] Run the core tests: all pass, existing files unedited. Commit.

### Task 2: The app stops assuming one guide

**Files:** create `apps/web/src/lib/guide/guides.ts`, `apps/web/src/lib/guide/save-handler.ts`; modify `save.ts`, `pending-age.ts`, `pending-answers.ts`, `after-sign-in.ts`, `client-api.ts`, the save route, `ConfirmSave`, `SaveGuide`, `PendingGuide`, `SavedGuideNote`, `GuideDetails`, `GuideRoute`, `SignOutSubmit`, `DeleteAccountSection`, `TodayView`, `RoutePageView`, `EmptyState`, `RouteStepList`, `FocusActionCard`; test `apps/web/tests/guides.test.ts`.

**Produces:**
- `GUIDES: Record<GuideId, { path: string; savePath: string; pendingKey: string; name: string }>`
- `savePlannedRoute(tx, { userId, guide, version, facts, planHash, replaceExisting, correlationId, existsMessage })`; `saveGuideRoute` calls it
- `guideSaveHandler({ path, visible, answers, save })` returning the `POST` function
- `pendingStore(key, schema)` returning `{ store, read, clear, has }`; the existing functions stay as the ID guide's
- `clearAllPending(storage)`
- `openGuides: GuideId[]` replaces the `guide` boolean in signed-in views

- [ ] Write failing tests: `afterSignIn` accepts both save paths and nothing else; `dropOldPending` and `clearAllPending` cover both keys; a record without `notice` renders and one with it shows the notice before the instructions.
- [ ] Implement. Run the whole web suite: existing guide tests pass unedited. Commit.

### Task 3: Food rules and planner

**Files:** create `packages/core/src/rules/virginia-food.ts`, `packages/core/src/rules/food-planner.ts`; test `packages/core/tests/food-planner.test.ts`.

**Produces:**
- `FoodStepKey = 'apply-snap' | 'apply-with-staff' | 'ask-program' | 'find-person' | 'ask-medicaid' | 'medicaid-inside' | 'ask-ssn' | 'interview' | 'send-papers' | 'three-months'`
- `FoodAnswers = { citizen: 'no' } | { citizen: 'yes'; staying: 'inside' } | { citizen: 'yes'; staying: 'housed' | 'no-address' | 'program'; treatment?: 'yes' | 'no'; money: 'under-150' | 'rent-over' | 'neither' | 'unsure'; identity: FoodPaper[]; ssnKnown: boolean }`
- `planFood(book: FoodRulebook, answers: FoodAnswers, today: string): { kind: 'route'; steps: FoodPlannedStep[] } | { kind: 'legal-aid' }`
- `VIRGINIA_FOOD: FoodRulebook`

- [ ] Reread each source in the spec's table before writing its rule.
- [ ] Write failing tests: the ten expected routes in full order after the engine runs; every combination of answers (first step per case, no loops, case 9 never a route); every rule has an official source and a date; no mention of registering to vote.
- [ ] Implement, run, commit.

### Task 4: Food copy, answers and page

**Files:** create `apps/web/src/lib/food/{copy,answers,answers-schema,result}.ts`, `apps/web/src/app/virginia-food/{page.tsx,actions.ts}`, `apps/web/src/components/guide/{FoodForm,FoodRoute}.tsx`; modify `visibility.ts`, `globals.css`; test `apps/web/tests/food-guide.test.ts`.

**Produces:** `parseFoodAnswers(form)`, `foodResultFor(answers, today)`, `planFoodRoute(answers, today, options)`, `foodGuideVisible(env?, book?)`, `buildFoodGuide(previous, form)`, `previewFoodGuide(answers)`.

- [ ] Write failing tests: the notice is in every route; no promise about qualifying (`/\byou (will|won.t|do not|don.t|do|should) (not )?(qualify|get benefits)/i`); fast wording only for the two money answers and "unsure"; the prison form in "Bring" only when held; case 8 drops leftover answers; nothing is logged; the action refuses to run while hidden.
- [ ] Implement. Check at 375px and without JavaScript. Commit.

### Task 5: Saving a food route

**Files:** create `apps/web/src/app/virginia-food/save/page.tsx`, `apps/web/src/app/api/guide/virginia-food/save/route.ts`, `apps/web/src/lib/food/save.ts`; test `apps/web/tests/food-save.integration.test.ts`.

- [ ] Write failing tests against the local database: save both guides; replace each and find the other untouched; same answers twice changes nothing; the combined order with and without a ready ID application that has a deadline; the notice survives saving.
- [ ] Implement. The save page says the route's wording can show a treatment program or prison when it does. Commit.

### Task 6: Home page, records and browser tests

**Files:** modify `PublicHome`, `EmptyState`, `sitemap.ts`, `privacy/page.tsx`, `playwright.config.ts`, `check-review.ts`; docs PD-004 (new), ADR-007, documentation index, runbook, `AGENTS.md`; test `apps/web/tests/{home-page,site-metadata,privacy-page}.test.ts`, `apps/web/tests/e2e/virginia-food.spec.ts`.

- [ ] Write failing tests: food first then ID when both are open; unchanged output when `FOOD_GUIDE` is unset.
- [ ] Browser tests: signed out, keyboard, 390px, no JavaScript, accessibility, saving through an emailed link, the adults-only line.
- [ ] Run every gate in `AGENTS.md`. Commit, then one fresh review of the whole branch.
