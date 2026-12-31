# Virginia ID guide: design

**Status:** Approved by the owner 2026-12-31  
**Date:** 2026-12-31  
**Rules last read:** 2026-12-31

## Why

The owner has dropped the mobile app and wants the website to be as good as
possible. Today the site gives a visitor nothing before sign-in, starts blank
after it, and knows no rules. A person must already know the steps that
Pathfinder promises to show.

This guide answers one question completely: *I was released in Virginia and I
have no ID. What do I do first, why, and what does it unlock?*

## Goals

- Anyone can get a full, ordered ID route without an account.
- The route starts from the papers the person has now, and breaks the loop in
  which an ID needs a birth certificate and a birth certificate needs an ID.
- Every step names what to bring, the cost, why it comes now, what it unlocks,
  the official source, and the date we last checked it.
- When no confirmed way exists, the guide says so and names who to call.
- Saving to an account is offered after the route is shown, never before.

## Non-goals

- Other states, REAL ID, driver's licenses, and driver privilege cards.
- Routes for people who are not U.S. citizens, or who were born outside the
  United States. The guide stops and links to DMV's document list. A wrong
  answer there can harm someone.
- Applicants under 18.
- Spanish in this release. All guide copy lives in one file so it can follow.
- Collecting reports of what offices accept. See "Later".
- Pricing or payment.

## Anti-goals

- Sending someone to a counter with papers that office does not list.
- A polished answer built on an old rule that looks current.
- Asking for a name, email, ID number, or offense.

## What the rules say

| Rule | Source | Standing |
|---|---|---|
| An ID card needs one proof of identity, one of legal presence, two of Virginia residency, and one of Social Security number if issued. Originals only. | [DMV ID page](https://www.dmv.virginia.gov/licenses-ids/id-cards/get-id) | Confirmed |
| No Social Security proof is needed if the person knows the number and DMV can verify it electronically. | DMV 141 | Confirmed |
| A U.S. birth certificate or an unexpired U.S. passport is on both the identity and the legal presence lists. DMV 141 groups them under one heading, "Proof of Identification and Legal Presence", so one paper fills both. | DMV 141 | Read from the form; **confirm in call 5** |
| Residency takes two primary proofs, or one primary and one secondary. A utility bill two months old or less is primary. Postmarked mail is secondary. | DMV 141 | Confirmed |
| The card costs $10 to $16 and is mailed. USPS does not forward it. | [DMV ID page](https://www.dmv.virginia.gov/licenses-ids/id-cards/get-id) | Confirmed |
| The Offender Information Form, issued in the last 120 days, proves identity and can serve as both proofs of residency. It is not on the legal presence list. | [DMV 141, 07/01/2026](https://www.dmv.virginia.gov/sites/default/files/documents/DMV-141_draft_07012026.pdf) | **Conflict 1** |
| State prison must give a person confined at least 90 days a birth certificate, Social Security card, or ID. If that is not possible, it gives an Offender Identification form. For 120 days after release the form proves identity and Virginia residency, and *may* prove legal presence or Social Security number. DMV refuses it if it cannot be verified. | [Va. Code 53.1-31.4](https://law.lis.virginia.gov/vacode/title53.1/section53.1-31.4/) | Confirmed; **conflict 2** |
| A Virginia birth certificate needs one primary document or two secondary ones. | [DMV records list](https://www.dmv.virginia.gov/records/vital/acceptable-records) | Confirmed |
| The "Virginia Criminal Justice Agency Offender Information Form" is a primary document for a birth certificate. No time limit is stated. | [DMV](https://www.dmv.virginia.gov/records/vital/acceptable-records), [VDH](https://www.vdh.virginia.gov/vital-records/id-requirements/) | Confirmed; **open 3** |
| A U.S. Probation Offender Information Form is also a primary document for a birth certificate. | Same two lists. It is not on any DMV 141 list. | Confirmed |
| Secondary documents include a Medicare or Medicaid card, a utility bill under 6 months old, certified school records, a DD-214, a Selective Service card, and a state ID or license expired 5 years or less. | [DMV records list](https://www.dmv.virginia.gov/records/vital/acceptable-records) | Confirmed |
| A birth certificate costs $17 at any DMV office, charged even if no record is found, or $15 by mail, which takes up to 4 weeks. | [DMV records page](https://www.dmv.virginia.gov/records/vital), [VDH FAQ](https://www.vdh.virginia.gov/vital-records/frequently-asked-questions/) | Confirmed |
| With no documents, a parent, spouse, child, sibling, or grandparent can request it with their own ID. | [VDH FAQ](https://www.vdh.virginia.gov/vital-records/frequently-asked-questions/) | Confirmed |
| An approved homeless shelter agreement is a primary proof of residency. | DMV 141 | Confirmed |

**Conflict 1.** The 07/01/2026 edition has "draft" in its file name. The 2022
and 2024 editions, also still on DMV sites, list the form for residency only.
The statute supports identity and residency in either case.

**Conflict 2.** The statute counts 120 days from release. DMV counts from issue.
The guide uses whichever ends first.

**Open 3.** The law and the agencies use different names for the form. No source
says they are the same document.

### Before launch

> Superseded 2026-12-31. The owner chose to launch on published sources instead of
> calls. PD-003 records the decision, and `confirmations` in the rulebook records
> each answer. DMV links the 06/28/2024 form, which counts the prison form as one
> proof of address, so case 1 below now also gathers one more.

These six questions need a phone call to DMV, (804) 497-7100, and VDH Vital
Records, (804) 662-6200. **The guide does not go live until each has an answer,
the name of the office, and a date.**

1. Which DMV 141 edition is in force?
2. Is the prison's Offender Identification form the same as the Offender
   Information Form on the DMV and VDH lists? Do local jails issue it?
3. Does DMV accept it as proof of legal presence?
4. Can a person buy a Virginia birth certificate and apply for an ID card in the
   same visit?
5. Does one birth certificate prove both identity and legal presence?
6. Can the form still be used to order a birth certificate after 120 days?

The owner makes these calls. Building can start before they are done: the new
home page and the guide stay behind a server setting that is off in production
until the answers are in the rulebook.

If the answer to 3 is yes, case 1 can go straight to the ID card, and the birth
certificate becomes a later, separate step. If the answer to 2 is no, the guide
drops the form as a way to get a birth certificate, and cases 1 and 2 below fall
to the other alternatives. These answers change the rulebook and its expected
routes, not the planner.

## How the loop breaks

```text
              needs ID
Birth certificate <------> State ID
              needs birth certificate

Ways in, any one of which is enough:
  prison form | probation form | two secondary papers | a relative with ID
        \___________ birth certificate ___________/
                            |
             state ID (+ two proofs of address)
```

The form breaks the loop at the **birth certificate**, not at the ID card. DMV's
list accepts the form for identity and address but not legal presence, so a
person holding only the form still needs the birth certificate first. The guide
never tells someone to rely on the statute's "may".

## What the person sees

**`/`** Signed out, this becomes a short public page: what Pathfinder does, one
main button, "Get your Virginia ID", and a sign-in link. Signed in, it remains
Today.

**`/virginia-id`** One page, one form, no account:

1. Which of these do you have? (checkboxes, plain names, "None of these")
2. If the prison form is ticked: the date printed on it, and the release date
3. Where were you born? Virginia, another state, or outside the U.S.
4. Do you know your Social Security number? Yes or no. The number is never asked.
5. What can show your Virginia address? (checkboxes, including a shelter
   agreement; a utility bill is offered as "two months old or less" and "two to
   six months old", because the two lists differ)
6. If nothing would get a birth certificate: can a close relative with ID help?

The result appears on the same page:

```text
Your route to a Virginia ID

1. Get your birth certificate                      DO THIS FIRST
   Why now    DMV needs it to prove you can be in the U.S. Your prison
              form is enough to order it.
   Go to      Any DMV customer service center
   Bring      Your prison form, original
   Cost       $17, charged even if they find no record
   Unlocks    Your state ID
   Source     Virginia DMV, checked Dec 31, 2026

2. Apply for your state ID                         BY APR 2
   Why now    Your prison form proves your address only until Apr 2.
   Bring      Birth certificate, prison form. Know your Social Security number.
   Cost       $10 to $16
   Unlocks    A job, a bank account, housing applications

[ Print ]  [ Save my route ]  [ They turned me away ]
```

"They turned me away" asks which paper was refused, removes it, and shows the
next route. As with the form, the answers go to the server to work out the route
and are not kept.

Below the form, the full document lists appear as ordinary page text. They help
people who cannot use the form, and let search engines find the page.

### Expected routes

All are U.S.-born adults who want a standard ID card and know their Social
Security number, unless stated.

| # | Has | Route |
|---|---|---|
| 1 | Valid prison form; born in Virginia | Birth certificate at DMV, then ID, by the form's last day |
| 2 | Prison form past its last day; no address papers; born in Virginia | Birth certificate with the form, marked "call first, your form is over 120 days old"; gather address proofs; then ID |
| 3 | Birth certificate, from any state, and valid prison form | ID now, by the form's last day |
| 4 | Medicaid card and a utility bill two months old or less; born in Virginia | Birth certificate; gather one more address proof; then ID |
| 5 | Nothing; close relative with ID; born in Virginia | Relative requests the birth certificate; gather address proofs; then ID |
| 6 | Nothing, no relative; born in Virginia | No confirmed way. Names what would open one, and the VDH number |
| 7 | No birth certificate; born in another state | Order from the birth state; gather address proofs if needed; then ID |
| 8 | Born outside the U.S. | No route. DMV's list and phone number |
| 9 | Unexpired U.S. passport, no address papers | Gather address proofs; then ID |
| 10 | Case 1, does not know Social Security number | Adds "find a paper showing your full number", with DMV's list. Replacement-card rules are not given until SSA's page has been read |
| 11 | Probation form only; born in Virginia | Birth certificate; gather address proofs; then ID |
| 12 | Case 1, but the form ends before the birth certificate could arrive | Same first step; gather address proofs, because the form will no longer prove address; then ID |

The guide never suggests registering to vote as a way to get a document. A
felony conviction can make that a crime.

## Approaches

The owner chose an open guide over one behind sign-in and over polishing the
present site. For the build, three ways were weighed:

- **Rulebook plus planner (chosen, builder's call).** Rules are data. A planner
  picks which alternatives apply and hands ordinary Actions, Dependencies, and a
  Deadline to the existing Route Engine. The engine and stored Routes do not
  change. It needs an ADR.
- **Teach the engine "any one of".** More general, but it changes the graph,
  stored snapshots, and every explanation for one guide.
- **A hand-written page per case.** Quickest. It repeats each rule in many
  places, so one missed edit gives wrong advice.

## How it is built

**Rulebook** (`packages/core/src/rules/`). Its lists are transcribed from the
DMV 141 edition confirmed in call 1, limited to papers a U.S. citizen would use.
Old versions stay in the repository so saved routes can be traced. Typed data, versioned as
`va-id/2027.1`. Each rule has an id, jurisdiction, effective dates, source URL,
source edition, date checked, and owner, as the dependency-graph document already
requires. It describes documents, what each proves, and steps that yield one.

**Planner.** A pure function: rulebook, answers, and today's date in; a plan out.
It begins with the papers held, adds any step whose needs can be met, and repeats
until nothing new can be added. A step counts only when reachable from papers the
person has, so two steps can never wait on each other. If the ID cannot be
reached, it returns what is missing.

There are three kinds of step:

- *Office step:* an office issues a paper. Every need must be met first.
- *Gather step:* the person collects address proofs or a paper showing their
  Social Security number. It has no official prerequisite, so it can always be
  added, and it lists what counts. Birth certificate evidence is never a gather
  step; without it the honest answer is case 6.
- *Outside step:* case 7 only. It links to the CDC's list of state offices, shows
  no cost or requirements, and says we have not checked that state's rules. One
  link covers every state, so no other state's data is kept.

Time limits belong to each use of a paper, not to the paper. The prison form has a
last day for the ID card and none stated for a birth certificate.

When several plans reach the ID, the planner prefers one that fits the form's last
day, then the fewest errands (each office visit or mailing is one), then the
shortest stated wait, then the lowest cost, then rule id. A DMV counter visit
therefore beats a four-week mail order that costs $2 less. The page still names
the mail option.

**Boundary.** The planner decides *which* steps apply. The Route Engine alone
decides their order and the first step. No AI is used.

**Where it runs.** On the server, as the frontend architecture requires for
sequencing. The form posts its answers; the server returns the route. It does not
touch the database, write answers to logs, or put them in the address bar. The
form works without JavaScript; printing and saving may need it.

**Saving.** "Save my route" keeps the answers in that browser for up to 24 hours,
then sends the person to sign in. On return, the page shows the route again and
asks for confirmation. The server recomputes it from the answers, never trusting
a posted route, and writes Confirmed Facts in one transaction. Provenance names
the rule and rulebook version. The browser copy is deleted on success. If the
email link opens on another device, the page says so and offers the form again.
The save screen warns people on shared computers.

**What a saved step keeps.** A saved Action carries an optional guide record: step
key, why it comes now, what to bring, cost, source, rulebook version, and date
checked. The Route shows it in place of the generic reason. Facts are stored as
JSON, so no migration is needed. The rule reference goes in the existing
Provenance source reference; the unused rule id column expects another format.

**Saving again.** An account has one current ID route. If one exists, the page
says so and asks before replacing it. Completed steps stay complete, open guide
steps are replaced, and Facts the person added themselves are not touched. Saving
the same answers twice changes nothing.

**Saved routes and rule changes.** A saved route is a snapshot. It shows the date
its rules were checked and links to the guide; it does not rewrite itself.

**Keeping rules true.** Two separate dates apply:

- *Effective dates:* a rule past its end date is never used.
- *Review date:* 90 days after the last check. Past it, the step carries "Last
  checked on DATE. Call before you go", and a weekly workflow opens an issue.

The owner is the named reviewer. A quarterly recheck is a real commitment: about
fifteen rules, the DMV lists, and two phone calls.

## The rest of the site

Shipped as a second change, after the guide:

- The blank first screen offers the Virginia guide first and "add your own steps"
  second. Demonstration scenarios move to Account.
- Signed-in labels become plain. Canonical terms stay in code, API, and docs,
  with the glossary recording each display label.

| Now | Shown as |
|---|---|
| Focus Action | Do this next |
| Proposed Facts | Check these |
| Confirmed Facts | What you've confirmed |
| Provenance | Where this came from |
| Obligations | Appointments and check-ins |

"Route" stays. It is the product's name for the thing, and it is plain already.

## Governance

- A Product Decision covers signed-out access, the guide, and saving.
- An ADR covers verified rules and the planner's boundary with the engine.
- A second Product Decision covers display labels.
- The privacy page adds what the guide does with answers.
- The guide states that it is not legal advice and is not run by the state.

The guide is not a resource directory, which the Vision Lock rules out: it gives
one person's route, with reasons, and not a list of services.

## How we know it works

- Each expected route above is a test, written first.
- A test tries every combination of papers and proves that no plan loops, and
  that every office step's needs are met by a paper held or an earlier step.
- Tests cover the form's last day, the day after, and each date rule.
- Browser tests complete the guide signed out, at phone width, with a keyboard,
  and without JavaScript; then save it through sign-in.
- A test proves the guide makes no database call.
- Before launch, a person who has been through Virginia reentry uses it.
  If none can be found, the launch note says so.

## Later

- **Counter reports.** With consent, record what an office accepted or refused.
  This is the part competitors cannot copy, and it needs its own privacy design.
- Spanish, then a second state.

## Left to the builder

Page layout within the existing visual style, file names, the rulebook's exact
types, and the browser storage key.
