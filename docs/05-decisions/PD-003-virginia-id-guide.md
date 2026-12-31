# PD-003: Virginia ID Guide

**Status:** Proposed; approved when the owner merges it  
**Date:** 2026-12-31  
**Scope:** Signed-out access, the Virginia ID guide, and saving a guide Route

## Problem

Pathfinder gave a visitor nothing before sign-in, started blank after it, and
knew no rules. A person had to know already which step comes first. In Virginia,
the usual answer is circular: a state ID needs a birth certificate, and a birth
certificate needs identification.

## Decision

- Anyone may open the guide at `/virginia-id` and receive a Route without an
  account. Signed-out visitors to `/` see a short public page, whether or not the
  guide is open. While it is hidden, that page does not mention it.
- The guide asks which papers a person holds. It never asks for a name, email,
  identification number, or offense.
- Every official step shows what to bring, the cost, why it comes now, its
  source, and the date the rule was checked. When no confirmed way exists, the
  guide says so and names who to call.
- Answers are used to work out the Route and are not kept. Saving is optional,
  comes after the Route is shown, and requires a confirmation that shows it.
- An account holds one current guide Route. Saving a different one asks first,
  keeps completed steps, and never removes a Fact the person added.
- The guide covers adults born in the United States who want a standard Virginia
  ID card. Everyone else is sent to the official list.
- The guide stays hidden in production until the owner has turned it on and each
  of the six open questions in the rulebook has an answer and its sources.
- On 2026-12-31 the owner decided to launch on published sources, without calls to
  the agencies. Three questions are answered by a source. No source settles the
  other three: whether the prison form proves legal presence, whether one visit
  is enough, and whether the form can order a birth certificate after 120 days.
  The guide relies on none of them, and tells the reader to ask or call.
- The prison form's last day is the earlier of 120 days from release, which the
  statute sets, and 120 days from issue, which only DMV's draft form states. The
  issue date is a caution. When the release date is blank, the guide has only the
  issue date, so it tells anyone released before that date to go sooner.
- Every route says that it comes from published rules, that no office has
  confirmed it, and which number to call first.

## Consequences

The answers a person gives, and the Route they confirm on the save page, are
their Confirmed Facts. ADR-007 describes how verified rules produce the steps.

Rules go out of date. The owner reviews them every 90 days. A weekly check opens
an issue when one is due, and an overdue step tells the reader to call first.

## Explicit Non-Decisions

- Other states, REAL ID, licenses, and Spanish are not included.
- Pathfinder does not collect reports of what an office accepted or refused.
