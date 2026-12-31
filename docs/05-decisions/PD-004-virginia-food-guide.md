# PD-004: Virginia Food Guide

**Status:** Proposed; approved when the owner merges it  
**Date:** 2026-12-31  
**Scope:** A signed-out SNAP guide, its notice, and a second saved guide Route

## Problem

An ID takes weeks. Food cannot wait that long, and in Virginia it does not have to:
a name, an address, and a signature are enough to apply for SNAP, and the first month
counts from that day. Many people coming home believe they need ID first, or that a
felony rules them out.

## Decision

- Anyone may open the guide at `/virginia-food` and receive a Route without an account.
  Saving is optional and works as PD-003 describes.
- It is for adults in Virginia. It asks up to six questions: citizenship, where the
  person is staying, whether a program that gives most meals is a treatment program,
  how tight money is, which papers they hold, and whether they know their Social
  Security number. It never asks for a name, an amount, a number, or an offense.
- Applying comes first. Everything the office will ask for comes after it.
- Each Route adds one step to ask for Medicaid. The guide does not go further into
  Medicaid's rules.
- The first step of every Route carries a notice. The application asks about
  probation or parole violations, fleeing a felony charge, and some convictions, and
  the office can share answers with police who are looking for someone. The notice says
  to answer truthfully, and to call legal aid first when any of it may apply.
- The guide never says that a reader will or will not qualify. The office decides.
- Someone who is not a citizen, or is not sure, gets no Route. They are sent to legal
  aid and the state's page.
- An account holds one Route from each guide. Replacing one leaves the other alone.
- The save page says when a Route's words show that a person is in a program, or in
  prison or jail.
- The guide stays hidden in production until the owner turns on `FOOD_GUIDE`.
- No source settles two questions: whether the prison form proves identity for SNAP,
  and which phone line takes applications. No step relies on either. The guide says to
  have a person's name ready as well, and sends people to the local office first.

## Consequences

Signed-out visitors see food before the ID on the home page, because it can be done the
same day. The Route Engine still decides the order of a saved Route.

Benefit rules change more often than ID rules, so the 90-day review costs more.

## Explicit Non-Decisions

- Children's benefits, WIC, cash assistance, other states, and Spanish are not included.
- The guide does not estimate a benefit amount.
- No one who has been through reentry has tried either guide.
