# Virginia ID Guide Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A public page that turns the papers a person has into an ordered route to a Virginia ID card, with optional saving to an account.

**Architecture:** Virginia's rules are typed data in `packages/core`. A pure planner picks the steps that apply; the unchanged Route Engine orders them. A server action renders the result without touching the database. Saving recomputes the plan on the server and writes Confirmed Facts that carry a guide record.

**Tech Stack:** TypeScript, Next.js 16.5 server actions, React 19, Zod 4, Drizzle on Postgres, Vitest, Playwright. No new dependencies.

**Spec:** [2026-12-31-virginia-id-guide-design.md](../specs/2026-12-31-virginia-id-guide-design.md)

**Not in this plan:** the spec's "The rest of the site" (first screen and plain labels). It ships as a second change with its own plan.

## Global Constraints

- The guide is hidden in production until all six phone questions are answered in the rulebook.
- Never ask for a name, email, ID number, or offense. Ask only whether the person knows their Social Security number.
- The guide makes no database call, logs no answers, and puts no answers in the address bar.
- The planner decides which steps apply. The Route Engine alone decides order and the first step. No AI.
- Every office and gather step shows its source and the date checked. The outside step says "We have not checked this state's rules".
- Never suggest registering to vote. Never rely on the statute's "may".
- The form works without JavaScript.
- All guide copy lives in one file. Copy says what we know, in short plain sentences.
- `apps/web/AGENTS.md` applies: read the bundled Next.js docs before writing Next code.
- Test only against a local database. `.env.local` points at production.
- Branch `feat/virginia-id-guide` from fresh `main`. Commit per task, with no attribution lines. Push or open a PR only when the owner asks.

## Review Focus

1. **The date on the form is unknown.** The person ticks the prison form and does not know its date. Expected: it still helps order the birth certificate and is not used for the ID card. (Task 3)
2. **It is evening in Virginia.** The server's UTC date is already tomorrow. Expected: the last day is judged by Virginia's date. (Task 5)
3. **Contradictory ticks.** "None of these" plus a paper. Expected: a plain message asking which is right, with answers kept. (Task 5)
4. **A saved step the person linked to.** They save a new route that drops that step. Expected: a clear refusal naming the step, never a broken Route. (Task 9)
5. **A shared computer.** Saved answers are over 24 hours old, malformed, or left by someone else. Expected: old or bad copies are deleted unread, and nothing is saved without a confirmation showing the route. (Task 10)

## File Structure

| File | Responsibility |
|---|---|
| `packages/core/src/rules/types.ts` | Rulebook, answers, and plan types |
| `packages/core/src/rules/virginia-id.ts` | Virginia data and the six confirmations |
| `packages/core/src/rules/dates.ts` | Day arithmetic on `YYYY-MM-DD` |
| `packages/core/src/rules/planner.ts` | `planGuide` |
| `packages/core/src/rules/plan-route.ts` | Plan to Facts to Route |
| `packages/core/src/rules/review.ts` | Overdue rules and launch readiness |
| `apps/web/src/lib/guide/copy.ts` | All guide text |
| `apps/web/src/lib/guide/answers.ts` | Form parsing and validation |
| `apps/web/src/lib/guide/visibility.ts` | The production gate |
| `apps/web/src/lib/guide/save.ts` | Transactional save |
| `apps/web/src/lib/guide/pending-answers.ts` | The 24-hour browser copy |
| `apps/web/src/app/virginia-id/` | Page, action, and save page |
| `apps/web/src/components/guide/` | Form, route, and guide details |

---

### Task 1: Record the decisions

**Files:**
- Create: `docs/05-decisions/PD-003-virginia-id-guide.md`, `docs/05-decisions/ADR-007-verified-rules-and-planner.md`
- Modify: `docs/00-governance/documentation-index.md`, `docs/06-development/repository-structure.md:183`, `scripts/validate_documentation.py` (`docs/05-decisions` 8 to 10)

- [ ] **Step 1:** Add both files, following PD-002's headings and its "approved when the owner merges it" status. PD-003 records signed-out access, the guide, saving, and the production gate. ADR-007 records rules as data, the planner's boundary with the Route Engine, the guide record on Actions, and string rule references in `sourceReference`.
- [ ] **Step 2:** Run `python3 scripts/validate_documentation.py`. Expected: FAIL, "contains 10 Markdown files; expected 8".
- [ ] **Step 3:** Update the count, the index, and the structure document. Run again. Expected: passed, 75 files.
- [ ] **Step 4:** Commit the spec, this plan, and the records: `docs: record the Virginia ID guide decisions`.

### Task 2: The rulebook

**Files:**
- Create: `packages/core/src/rules/types.ts`, `packages/core/src/rules/virginia-id.ts`, `packages/core/src/rules/review.ts`
- Modify: `packages/core/src/index.ts`
- Test: `packages/core/tests/rulebook.test.ts`

**Interfaces:**
- Produces:

```ts
export type Purpose =
  | 'identity' | 'legal-presence' | 'residency-primary' | 'residency-secondary'
  | 'ssn' | 'birth-primary' | 'birth-secondary';
export interface Need { purpose: Purpose; count: number }
/** Met when every Need in any one inner list is met. */
export type AnyOf = Need[][];
export interface RuleSource { label: string; url: string; edition: string; checkedOn: string }
export interface RuleMeta {
  id: string; jurisdiction: 'US-VA'; owner: string;
  effectiveFrom: string; effectiveTo?: string; source: RuleSource;
}
/** `fills` is how many proofs one paper counts as. `validDays` limits this use only. */
export interface PaperUse extends RuleMeta { paper: PaperId; purpose: Purpose; fills: number; validDays?: number }
export interface StepRule extends RuleMeta {
  key: StepKey; kind: 'office' | 'gather' | 'outside';
  requires: AnyOf[]; yields: PaperId[];
  costLabel?: string; costCents: number; planDays: number; mailOption?: string;
}
export interface Confirmation { id: 1|2|3|4|5|6; question: string; answer: string|null; office: string|null; answeredOn: string|null }
export interface Rulebook { version: string; uses: PaperUse[]; steps: StepRule[]; confirmations: Confirmation[] }
export const VIRGINIA_ID: Rulebook; // version 'va-id/2027.1'
export function overdueRules(book: Rulebook, today: string): RuleMeta[];
export function launchReady(book: Rulebook): boolean;
```

- `PaperId`: `prison-form`, `probation-form`, `birth-certificate`, `us-passport`, `state-id-1yr`, `state-id-5yr`, `medicaid-card`, `utility-bill-2mo`, `utility-bill-6mo`, `school-records`, `dd214`, `selective-service`, `relative-with-id`, `lease`, `shelter-agreement`, `change-of-address`, `bank-statement`, `pay-stub`, `medical-bill`, `postmarked-mail`, `government-letter`, `business-bill`, `ssn-known`, `ssn-paper`, `address-proofs`, `state-id`.
- `StepKey`: `birth-certificate-dmv`, `birth-certificate-relative`, `birth-certificate-other-state`, `gather-address`, `gather-ssn`, `state-id`.

Values, from the spec's rules table and DMV 141 (07/01/2026):

| Step | Kind | Requires | Yields | Cost | Plan days |
|---|---|---|---|---|---|
| `birth-certificate-dmv` | office | 1 birth-primary, or 2 birth-secondary | `birth-certificate` | $17, charged even if they find no record | 7 |
| `birth-certificate-relative` | office | `relative-with-id` (birth-primary use that applies to this step only) | `birth-certificate` | $15 by mail | 28 |
| `birth-certificate-other-state` | outside | none | `birth-certificate` | none shown | 28 |
| `gather-address` | gather | none | `address-proofs` | none | 0 |
| `gather-ssn` | gather | none | `ssn-paper` | none | 0 |
| `state-id` | office | 1 identity; 1 legal-presence; 2 residency-primary, or 1 primary and 1 secondary; 1 ssn | `state-id` | $10 to $16 | 0 |

`planDays` is our planning allowance, not an official time. Say so in its comment, and never show it.

| Paper | Uses |
|---|---|
| `prison-form` | identity 120 days; residency-primary fills 2, 120 days; birth-primary, no limit |
| `probation-form` | birth-primary |
| `birth-certificate` | identity; legal-presence |
| `us-passport` | identity; legal-presence; birth-primary |
| `state-id-1yr` | birth-primary |
| `state-id-5yr`, `medicaid-card`, `school-records`, `dd214`, `selective-service` | birth-secondary |
| `utility-bill-2mo` | birth-secondary; residency-primary |
| `utility-bill-6mo` | birth-secondary |
| `lease`, `shelter-agreement`, `change-of-address`, `bank-statement`, `pay-stub`, `medical-bill` | residency-primary |
| `postmarked-mail`, `government-letter`, `business-bill` | residency-secondary |
| `address-proofs` | residency-primary fills 2 |
| `ssn-known`, `ssn-paper` | ssn |

- [ ] **Step 1: Write the failing tests**

```ts
it('gives every rule a source, owner, and check date', () => {
  for (const rule of [...VIRGINIA_ID.uses, ...VIRGINIA_ID.steps]) {
    expect(rule.source.url).toMatch(/^https:\/\/([a-z]+\.)*(virginia|cdc)\.gov\//);
    expect(rule.source.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(rule.owner).not.toBe('');
  }
});
it('has unique rule ids', () => { /* set size equals length over uses and steps */ });
it('does not count the prison form as legal presence', () => {
  expect(VIRGINIA_ID.uses.some(u => u.paper === 'prison-form' && u.purpose === 'legal-presence')).toBe(false);
});
it('never mentions voter registration', () => {
  expect(JSON.stringify(VIRGINIA_ID)).not.toMatch(/voter/i);
});
it('flags a rule on day 91, not day 90', () => {
  // rulebook copy with every checkedOn '2027-01-01'
  expect(overdueRules(copy, '2027-04-01')).toHaveLength(0);
  expect(overdueRules(copy, '2027-04-02')).toHaveLength(total);
});
it('is not launch ready until all six answers have an office and a date', () => {
  expect(launchReady(VIRGINIA_ID)).toBe(false);
  expect(launchReady(withAllSixAnswered)).toBe(true);
  expect(launchReady(withFiveAnswered)).toBe(false);
});
```

- [ ] **Step 2:** Run `pnpm --filter @pathfinder/core test rulebook`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement. Read the CDC link from the VDH FAQ page; do not write it from memory. If it cannot be read, use the FAQ page itself. `checkedOn` is `2026-12-31` only for sources the spec lists as read.
- [ ] **Step 4:** Run again. Expected: PASS. Run `pnpm typecheck`.
- [ ] **Step 5:** Commit `feat(core): add the Virginia ID rulebook`.

### Task 3: The planner

**Files:**
- Create: `packages/core/src/rules/dates.ts`, `packages/core/src/rules/planner.ts`
- Modify: `packages/core/src/index.ts`
- Test: `packages/core/tests/planner.test.ts`

**Interfaces:**
- Consumes: Task 2 types.
- Produces:

```ts
export interface GuideAnswers {
  papers: PaperId[];                 // held papers; includes ssn-known and relative-with-id
  formIssuedOn?: string;             // undefined when unknown
  releasedOn?: string;
  born: 'virginia' | 'other-state' | 'outside-us';
}
export interface PlannedStep {
  key: StepKey; rule: StepRule; dependsOn: StepKey[];
  bring: PaperId[];                  // held, or yielded by an earlier step
  have: PaperId[];                   // gather-address only: address proofs already held
  flags: Array<'form-over-120-days' | 'rule-overdue'>;
}
export type GuidePlan =
  | { kind: 'route'; steps: PlannedStep[]; formLastDay?: string }  // set only when state-id uses the form
  | { kind: 'no-confirmed-way'; missing: Purpose[] }
  | { kind: 'not-covered' };
export function addDays(day: string, days: number): string;
export function formLastDay(issuedOn?: string, releasedOn?: string): string | undefined;
export function planGuide(book: Rulebook, answers: GuideAnswers, today: string): GuidePlan;
```

**Algorithm:**

1. `outside-us` returns `not-covered`.
2. Drop uses and steps outside their effective dates. Offer `birth-certificate-dmv` and `birth-certificate-relative` only when born in Virginia, and `birth-certificate-other-state` only when born in another state.
3. `formLastDay` is the earlier of issue plus 120 and release plus 120, and is undefined if the issue date is. A dated use of the form counts only when `today + (sum of planDays of the steps before it) <= formLastDay`.
4. Enumerate the subsets of non-goal steps. There are at most 32. Keep a subset if repeatedly adding steps whose needs are met reaches `state-id`. Drop a subset if removing a step still reaches it.
5. Rank by: uses the form within its last day; fewest `office` and `outside` steps; fewest `gather` steps; lowest total `planDays`; lowest `costCents`; joined step keys.
6. `bring` is the smallest set of papers that meets the step's needs, preferring papers that fill more needs, then `PaperId` order. `dependsOn` is every planned step whose yield is in `bring`.
7. With no subset left, return the purposes of the birth certificate that no paper meets.

- [ ] **Step 1: Write the failing tests.** Today is `2026-12-31`. Valid form means issued and released `2026-12-03`. One table-driven test asserts step keys, `dependsOn`, and `formLastDay`. Steps are compared as sets, since the engine owns order.

| Case | Papers | Born | Expected steps before `state-id` | Last day |
|---|---|---|---|---|
| 1 | prison-form, ssn-known | virginia | birth-certificate-dmv | 2027-04-02 |
| 2 | prison-form issued and released 2026-06-01, ssn-known | virginia | birth-certificate-dmv flagged `form-over-120-days`, gather-address | none |
| 3 | birth-certificate, prison-form, ssn-known | other-state | none | 2027-04-02 |
| 4 | medicaid-card, utility-bill-2mo, ssn-known | virginia | birth-certificate-dmv, gather-address | none |
| 5 | relative-with-id, ssn-known | virginia | birth-certificate-relative, gather-address | none |
| 6 | ssn-known | virginia | `no-confirmed-way`, missing birth-primary and birth-secondary | |
| 7 | ssn-known | other-state | birth-certificate-other-state, gather-address | none |
| 8 | us-passport | outside-us | `not-covered` | |
| 9 | us-passport, ssn-known | virginia | gather-address | none |
| 10 | prison-form | virginia | birth-certificate-dmv, gather-ssn | 2027-04-02 |
| 11 | probation-form, ssn-known | virginia | birth-certificate-dmv, gather-address | none |
| 12 | prison-form issued 2026-09-05, ssn-known | virginia | birth-certificate-dmv, gather-address | none |

```ts
it('uses the earlier of issue and release', () => {
  expect(formLastDay('2026-12-03', '2026-12-10')).toBe('2027-04-02');
  expect(formLastDay('2026-12-10', '2026-12-03')).toBe('2027-04-02');
  expect(formLastDay(undefined, '2026-12-03')).toBeUndefined();
});
it('uses the form on its last day and not the day after', () => {
  // case 3 papers: today 2027-04-02 has no gather-address; today 2027-04-03 adds it
});
it('orders a birth certificate with a form whose date is unknown', () => {
  // case 1 without formIssuedOn: birth-certificate-dmv and gather-address, no formLastDay
});
it('never loops, and never sends a person without what the office lists', () => {
  // every subset of the 14 birth, identity, and SSN papers x virginia/other-state x
  // valid/expired/unknown form; address papers sampled as none, one primary,
  // primary + secondary. For each route: CycleDetector.hasCycle is false, and each
  // office step's requires is met by bring, where every bring item is held or
  // yielded by a step it depends on.
});
it('counts an address proof the person already has', () => {
  // case 4: gather-address.have equals ['utility-bill-2mo']; copy then asks for one more
});
it('drops a refused paper', () => {
  // case 1 without prison-form equals case 6
});
it('is stable when papers are given in another order', () => {});
```

- [ ] **Step 2:** Run `pnpm --filter @pathfinder/core test planner`. Expected: FAIL, `planGuide` not found.
- [ ] **Step 3:** Implement both files. Day arithmetic uses `Date.UTC`, never local time.
- [ ] **Step 4:** Run again. Expected: PASS, with the combination test under 10 seconds.
- [ ] **Step 5:** Commit `feat(core): plan an ID route from the papers a person has`.

### Task 4: From plan to Route

**Files:**
- Create: `packages/core/src/rules/plan-route.ts`
- Modify: `packages/core/src/domain/Provenance.ts` (document `verified_rule`), `packages/core/src/domain/Fact.ts`, `packages/core/src/graph/types.ts`, `packages/core/src/graph/GraphVersion.ts:deriveFromFacts`, `packages/core/src/routing/RouteVersion.ts`, `packages/core/src/routing/RouteEngine.ts`, `packages/core/src/index.ts`
- Test: `packages/core/tests/plan-route.test.ts`

**Interfaces:**
- Produces:

```ts
export interface GuideRecord {
  guide: 'va-id'; stepKey: StepKey; rulebookVersion: string; planHash: string;
  why: string; bring: string[]; goTo?: string; cost?: string; notes: string[];
  source: RuleSource;
}
export interface StepText { title: string; why: string; bring: string[]; goTo?: string; cost?: string; notes: string[] }
export type StepCopy = (step: PlannedStep, plan: GuidePlan & { kind: 'route' }) => StepText;
export function planToFacts(
  plan: GuidePlan & { kind: 'route' }, copy: StepCopy,
  options: { rulebookVersion: string; planHash: string; now: Date; newId: (ref: string) => string }
): Fact[];
export function routeForPlan(facts: Fact[]): RouteVersion;
```

- `payload.guide?: GuideRecord` sits beside `payload.value` on ACTION Facts. DEPENDENCY and DEADLINE Facts carry the same `guide` name and `planHash` only.
- `Action.guide?` and `RouteStep.guide?` pass through unchanged. The engine never reads them for ordering.
- Office and outside steps before the ID set `routing.blockerReduction` to 1. The engine then puts getting the birth certificate ahead of gathering papers.
- The deadline is 11:59 PM on `formLastDay` in `America/New_York`, as an ISO string, targeting `state-id`.

- [ ] **Step 1: Write the failing tests**

```ts
it('orders case 1 and names what each step unlocks', () => {
  expect(route.steps.map(s => s.guide?.stepKey)).toEqual(['birth-certificate-dmv', 'state-id']);
  expect(route.steps[0].status).toBe('FOCUS');
  expect(route.steps[0].unlocks).toEqual([stateIdTitle]);
  expect(route.steps[1].deadline).toBe('2027-04-03T03:59:00.000Z');
});
it('puts the birth certificate before gathering papers', () => { /* case 2: dmv, gather-address, state-id */ });
it('leaves Routes without a guide exactly as they were', () => {
  // an existing RouteEngine fixture: steps deep-equal the current output, with no guide key
});
```

- [ ] **Step 2:** Run `pnpm --filter @pathfinder/core test plan-route`. Expected: FAIL.
- [ ] **Step 3:** Implement. Omit `guide` when absent, so stored snapshots rebuild identically.
- [ ] **Step 4:** Run `pnpm --filter @pathfinder/core test`. Expected: all pass.
- [ ] **Step 5:** Commit `feat(core): turn an ID plan into a Route`.

### Task 5: Answers and the production gate

**Files:**
- Create: `apps/web/src/lib/guide/answers.ts`, `apps/web/src/lib/guide/visibility.ts`
- Modify: `turbo.json` (add `ID_GUIDE` to the web build's `env`), `apps/web/playwright.config.ts` (`ID_GUIDE: 'on'`)
- Test: `apps/web/tests/guide-answers.test.ts`, `apps/web/tests/guide-visibility.test.ts`

**Interfaces:**
- Produces:

```ts
export const guideAnswersSchema: z.ZodType<GuideAnswers>;
export type AnswerField = 'papers' | 'formIssuedOn' | 'releasedOn' | 'born' | 'ssn' | 'address';
export function parseAnswers(form: FormData, today: string):
  | { ok: true; answers: GuideAnswers }
  | { ok: false; errors: Partial<Record<AnswerField, string>> };
export function virginiaToday(now?: Date): string;
export function guideVisible(env?: { ID_GUIDE?: string; VERCEL_ENV?: string }, book?: Rulebook): boolean;
```

- `guideVisible` is true when `ID_GUIDE === 'on'` and either `VERCEL_ENV !== 'production'` or `launchReady(book)`. The setting alone can never open the guide in production.
- Form fields: `papers` (repeated, or `none`), `formIssuedOn`, `formDateUnknown`, `releasedOn`, `born`, `ssn` (`yes` or `no`), `address` (repeated, or `none`), `relative` (`yes` or `no`), `refused` (repeated).

- [ ] **Step 1: Write the failing tests**

```ts
it('judges the day in Virginia', () => {
  expect(virginiaToday(new Date('2027-04-03T02:00:00Z'))).toBe('2027-04-02');
});
it('rejects none plus a paper', () => { /* errors.papers is set */ });
it('needs a form date or "I don\'t know" when the prison form is ticked', () => {});
it('rejects a date after today, an impossible date, and an unknown paper', () => {});
it('stays hidden in production until the calls are answered', () => {
  expect(guideVisible({ ID_GUIDE: 'on', VERCEL_ENV: 'production' }, unanswered)).toBe(false);
  expect(guideVisible({ ID_GUIDE: 'on', VERCEL_ENV: 'production' }, answered)).toBe(true);
  expect(guideVisible({ ID_GUIDE: 'on', VERCEL_ENV: 'preview' }, unanswered)).toBe(true);
  expect(guideVisible({}, answered)).toBe(false);
});
```

- [ ] **Step 2:** Run `pnpm --filter web test guide-`. Expected: FAIL.
- [ ] **Step 3:** Implement. `parseAnswers` removes `refused` papers last.
- [ ] **Step 4:** Run again. Expected: PASS.
- [ ] **Step 5:** Commit `feat(web): read guide answers behind a production gate`.

### Task 6: The guide page

**Files:**
- Create: `apps/web/src/lib/guide/copy.ts`, `apps/web/src/app/virginia-id/page.tsx`, `apps/web/src/app/virginia-id/actions.ts`, `apps/web/src/components/guide/GuideForm.tsx`, `apps/web/src/components/guide/GuideRoute.tsx`, `apps/web/src/components/guide/GuideDetails.tsx`
- Modify: `apps/web/src/app/globals.css` (print rules)
- Test: `apps/web/tests/guide-action.test.ts`, `apps/web/tests/e2e/virginia-id.spec.ts`

**Interfaces:**
- Consumes: `planGuide`, `planToFacts`, `routeForPlan`, `parseAnswers`, `virginiaToday`, `guideVisible`.
- Produces:

```ts
export type GuideState =
  | { status: 'idle' }
  | { status: 'invalid'; errors: Partial<Record<AnswerField, string>>; values: Record<string, string[]> }
  | { status: 'answered'; answers: GuideAnswers; values: Record<string, string[]>; result: GuideResult };
export type GuideResult =
  | { kind: 'route'; steps: RouteStep[]; planHash: string }
  | { kind: 'no-confirmed-way'; openings: string[] }
  | { kind: 'not-covered' };
export async function buildGuide(prev: GuideState, form: FormData): Promise<GuideState>; // server action
export function resultFor(answers: GuideAnswers, today: string): GuideResult;             // lib/guide/copy.ts sibling, pure
export const stepCopy: StepCopy;
export const paperNames: Record<PaperId, string>;
export function GuideDetails(props: { guide: GuideRecord }): JSX.Element; // why, go to, bring, cost, source
```

Place `resultFor` in `apps/web/src/lib/guide/result.ts`. `planHash` is `sha256` from `lib/integrity` over `{ version, steps: keys and bring, formLastDay }`.

Page rules:

- Call `notFound()` when `guideVisible()` is false. Read the setting at request time, as the bundled docs describe for `connection()`.
- `GuideForm` uses `useActionState(buildGuide)` in a plain `<form>`. All six questions are present without JavaScript. With it, the form date and relative questions hide until they matter.
- Dates offer "I don't know". Errors sit beside their field, and focus moves to the first one.
- The result has a heading that takes focus, then steps in engine order, using the spec's sample as the copy model.
- `gather-address` names what the person has and asks only for what is missing:
  one more proof when `have` holds a primary one, otherwise two.
- "They turned me away" is a second submit carrying the same answers plus `refused`. It lists only the papers in `bring` that the person holds.
- "Print" calls `window.print()`. Print rules hide the form, navigation, and buttons, and print source addresses in full.
- Below the form, server-rendered text lists every accepted paper by purpose, from the rulebook.
- The footer says: "This is not legal advice. Pathfinder is not run by the state." Case 6 shows (804) 662-6200. `not-covered` shows (804) 497-7100 and the DMV list.
- The `rule-overdue` note reads "Last checked on DATE. Call before you go." The `form-over-120-days` note reads "Call first. Your form is over 120 days old."
- Set title, description, and canonical URL.

- [ ] **Step 1: Write the failing unit tests**

```ts
vi.mock('@pathfinder/core', async original => ({
  ...(await original<typeof import('@pathfinder/core')>()),
  db: new Proxy({}, { get() { throw new Error('The guide must not touch the database.'); } }),
}));
it('answers all twelve cases without the database', async () => {});
it('logs no answers', async () => { /* console spies are never called */ });
it('keeps what the person entered when an answer is invalid', async () => {});
it('refuses to run while the guide is hidden', async () => { /* rejects with notFound */ });
```

- [ ] **Step 2:** Run `pnpm --filter web test guide-action`. Expected: FAIL.
- [ ] **Step 3:** Implement the action, copy, and components. Follow the `mobile-density` skill.
- [ ] **Step 4:** Run again. Expected: PASS.
- [ ] **Step 5: Write the browser tests,** signed out, reusing the axe helper from `release-1.spec.ts`:
  - case 1 shows the birth certificate first, then the ID with its date, and the address bar never changes from `/virginia-id`
  - "mobile acceptance": the same at 390 pixels, with no sideways scrolling and no serious axe finding
  - keyboard only, from the first question to the result
  - `javaScriptEnabled: false` reaches the same route
  - refusing the prison form shows "no confirmed way" and the phone number
- [ ] **Step 6:** Run `pnpm --filter web test:e2e virginia-id`. Expected: PASS. If the sandbox blocks the browser, say so and rely on CI; do not report it as passed.
- [ ] **Step 7:** Commit `feat(web): add the Virginia ID guide`.

### Task 7: The public home page

**Files:**
- Create: `apps/web/src/components/PublicHome.tsx`
- Modify: `apps/web/src/app/page.tsx`
- Test: `apps/web/tests/e2e/virginia-id.spec.ts`, `apps/web/tests/home-page.test.ts`

- [ ] **Step 1: Write the failing tests.** Signed out and visible: heading, a "Get your Virginia ID" link to `/virginia-id`, and a sign-in link. Signed out and hidden: redirects to `/signin`, as today. Signed in: Today, either way.
- [ ] **Step 2:** Run `pnpm --filter web test home-page`. Expected: FAIL.
- [ ] **Step 3:** Implement with the present visual style and the locked value proposition verbatim: "Pathfinder builds your reentry route by showing what comes next, why it comes next, and what it unlocks."
- [ ] **Step 4:** Run unit and browser tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat(web): give signed-out visitors a home page`.

### Task 8: Guide details inside an account

**Files:**
- Modify: `apps/web/src/lib/client-api.ts` (`RouteStep.guide?`), `apps/web/src/components/FocusActionCard.tsx`, `apps/web/src/components/RouteStepList.tsx`, `apps/web/src/components/FactsView.tsx:534`, `apps/web/src/app/api/facts/route.ts` (supersede)
- Test: `apps/web/tests/api-lifecycle.integration.test.ts`

- [ ] **Step 1: Write the failing test:** correcting a guide Action's title through `supersede` and `confirm` keeps `payload.guide`; a client that posts its own `guide` in `propose` has it dropped.
- [ ] **Step 2:** Run it against a local `POSTGRES_URL`. Expected: FAIL, guide missing after the correction.
- [ ] **Step 3:** Copy `guide` from the stored Fact in the supersede branch, since the payload schema strips unknown fields. Do not add `guide` to the schema: it is server-owned.
- [ ] **Step 4:** Render `GuideDetails` in place of the generic explanation when `step.guide` exists. Label `verified_rule` as "official rule" in both provenance maps.
- [ ] **Step 5:** Run `pnpm test` with the local database. Expected: PASS.
- [ ] **Step 6:** Commit `feat(web): show what to bring on saved guide steps`.

### Task 9: Saving on the server

**Files:**
- Create: `apps/web/src/lib/guide/save.ts`, `apps/web/src/app/api/guide/virginia-id/save/route.ts`
- Modify: `apps/web/src/lib/route-service.ts` (`recordProvenance` gains an optional `sourceReference`; `verified_rule` maps to `VERIFIED_RULE`)
- Test: `apps/web/tests/guide-save.integration.test.ts`

**Interfaces:**
- Produces: `POST { answers: GuideAnswers; replaceExisting?: boolean; idempotencyKey: string }`
  - 200 `{ outcome: 'saved' | 'unchanged' | 'replaced'; reroute }`
  - 409 `GUIDE_EXISTS` when open steps from another plan exist and `replaceExisting` is not true
  - 409 `GUIDE_STEP_IN_USE` with the step's title
  - 422 `NO_ROUTE`; 401, 404 (hidden), and 429 as elsewhere

Behavior, in one transaction, following `changeActionStatus` for idempotency, audit, telemetry, and rate limits (30 a minute):

1. Recompute the plan from the answers. Never accept steps from the client.
2. If stored guide Facts share the new `planHash`, return `unchanged`.
3. For each step key: a completed Action stays and is not re-added; an open Action in both plans is superseded by its replacement, so links follow it; an open Action no longer needed is expired.
4. Expire old guide DEPENDENCY and DEADLINE Facts. Add the new ones, leaving out any that point at a completed step.
5. Before expiring an Action, look for a Confirmed or Proposed non-guide Fact that points at it, after following corrections. If one exists, refuse with `GUIDE_STEP_IN_USE`.
6. Record Provenance with source `verified_rule` and reference `va-id/2027.1#<rule id>`, a fact event, one Reroute, and an audit event that holds no answers.

- [ ] **Step 1: Write the failing integration tests**

```ts
it('saves case 1 as Confirmed Facts with the birth certificate first', async () => {});
it('changes nothing when the same answers are saved twice', async () => { /* fact count and reroute count equal */ });
it('asks before replacing, then keeps completed steps and the person\'s own Facts', async () => {});
it('keeps a link the person made to a step that is in both plans', async () => {});
it('refuses to drop a step the person linked to, and names it', async () => { /* 409, Route unchanged */ });
it('ignores a posted route and steps', async () => {});
it('does not save while the guide is hidden', async () => { /* 404 */ });
it('stores no answers in audit, events, or idempotency records', async () => {
  // no row holds releasedOn, formIssuedOn, or the papers list; idempotency keeps only its hash
});
```

- [ ] **Step 2:** Run with a local `POSTGRES_URL`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `pnpm test` with the local database. Expected: PASS.
- [ ] **Step 5:** Commit `feat(web): save a guide route to an account`.

### Task 10: Saving through sign-in

**Files:**
- Create: `apps/web/src/lib/guide/pending-answers.ts`, `apps/web/src/app/virginia-id/save/page.tsx`, `apps/web/src/components/guide/SaveGuide.tsx`
- Modify: `apps/web/src/app/signin/page.tsx`, `apps/web/src/components/guide/GuideRoute.tsx`
- Test: `apps/web/tests/pending-answers.test.ts`, `apps/web/tests/e2e/virginia-id.spec.ts`

**Interfaces:**
- Produces: `storePending(storage, answers, now)`, `readPending(storage, now): GuideAnswers | null`, `clearPending(storage)`. `readPending` deletes anything over 24 hours old or failing `guideAnswersSchema`.
- `/signin?next=` accepts only the exact value `/virginia-id/save`. Anything else is ignored. Read the `magic-link` skill first; the native GET form on `/verify` must not change.

- [ ] **Step 1: Write the failing tests:** 23 hours old returns answers; 25 hours old, bad JSON, and an unknown paper each return null and clear storage; `next=https://evil.example` and `next=//evil.example` sign in to `/`.
- [ ] **Step 2:** Run `pnpm --filter web test pending-answers`. Expected: FAIL.
- [ ] **Step 3:** Implement. "Save my route" stores the answers, then goes to sign-in, or straight to the save page if signed in. The save page shows the route and the account email, and saves only on "Save this route". It clears storage on success and on "Not mine, delete it". With nothing stored it says "Your answers are on the device where you started" and links to the guide. On `GUIDE_EXISTS` it asks "Replace your saved ID route?". The save control carries this warning: "On a shared computer, sign out when you finish."
- [ ] **Step 4: Browser test:** fill in case 1, save, and sign in through the flow in `magic-link-signin.spec.ts`. Confirm that Today shows the birth certificate with what to bring, and that storage is empty.
- [ ] **Step 5:** Run unit and browser tests. Expected: PASS.
- [ ] **Step 6:** Commit `feat(web): keep an ID route through sign-in`.

### Task 11: Keep the rules true, and finish the documents

**Files:**
- Create: `.github/workflows/rules-review.yml`, `packages/core/src/rules/check-review.ts`
- Modify: `packages/core/package.json` (`rules:review`), `.github/workflows/production-alert.yml` (add `Rules review`), `apps/web/src/app/privacy/page.tsx`, `AGENTS.md`, and the documents below
- Test: `packages/core/tests/rulebook.test.ts`

- [ ] **Step 1:** Write a failing test for `reviewReport(book, today): { overdue: string[]; exitCode: 0 | 1 }`, including that an empty rulebook exits 1. A check that examined nothing must not pass.
- [ ] **Step 2:** Implement it with a `tsx` entry point. Run `pnpm --filter @pathfinder/core rules:review`. Expected: exit 0, naming the number of rules checked.
- [ ] **Step 3:** Add the weekly workflow with `workflow_dispatch`, SHA-pinned actions copied from `ci.yml`, and a 10-minute limit. A failure opens an issue through `production-alert.yml`.
- [ ] **Step 4:** Privacy page, new section "The Virginia ID guide": answers are sent to the server to work out the route; they are not saved or logged; saving keeps a copy in the browser for up to 24 hours, then stores the steps in the account.
- [ ] **Step 5:** Update the route engine, domain model, dependency graph, frontend architecture, provenance and route API, data dictionary, risk register, acceptance tests, and operational runbook documents. The runbook gains the launch steps and the 90-day recheck.
- [ ] **Step 6:** Run every `gate:` line in `AGENTS.md`, `semgrep` on the changed files, then `copy-check` on `copy.ts` and `PublicHome.tsx` if they are listed copy. Show the owner each `copy-check` note and wait; fix none silently.
- [ ] **Step 7:** Commit `feat: check the ID rules every week`.

## Launch, after the build

1. The owner makes the two calls. Record each answer, office, and date in `confirmations`.
2. Change the uses, steps, and expected cases that an answer affects, tests first. If question 2 is no, remove the form's `birth-primary` use. If question 3 is yes, add its `legal-presence` use, and case 1 becomes a single step.
3. Ask someone who has been through Virginia reentry to use the preview. If no one can be found, the launch note says so.
4. The owner sets `ID_GUIDE` to `on` in Vercel production and redeploys. Check the signed-out page and one save on the live site.
