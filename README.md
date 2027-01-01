# Pathfinder

Someone comes home from prison with no ID, no food, and a list of appointments. Most of those tasks wait on each other. Pathfinder puts them in order. It shows what comes next, why it comes next, and what it unlocks.

**[pathfinder.windwardline.com](https://pathfinder.windwardline.com)** · [Change a made-up person's route](https://pathfinder.windwardline.com/example), no account needed

![Pathfinder’s home page: “Home from prison or jail? See what to do first,” with guides to food and a Virginia ID beside one person’s route](docs/readme-hero.png)

[![CI](https://github.com/windwardline/pathfinder/actions/workflows/ci.yml/badge.svg)](https://github.com/windwardline/pathfinder/actions/workflows/ci.yml)
[![Security analysis](https://github.com/windwardline/pathfinder/actions/workflows/security.yml/badge.svg)](https://github.com/windwardline/pathfinder/actions/workflows/security.yml)
[![Production health](https://github.com/windwardline/pathfinder/actions/workflows/production-health.yml/badge.svg)](https://github.com/windwardline/pathfinder/actions/workflows/production-health.yml)

## What it does

- **Virginia ID guide.** Virginia wants a birth certificate for an ID, and an ID for a birth certificate. The guide asks up to six questions and finds the way through with the papers a person has. Each step says where to go, what to bring, and what it costs. Each rule links to its official source and the date it was read. When there is no confirmed way, it says so and gives the phone number.
- **Virginia food guide.** It starts with where to find food today. Then it puts the SNAP application in order: apply with no ID, get through the interview, and keep the benefit after three months. It never says whether someone will qualify.
- **A personal Route.** People add a court date, a job offer, or a supervision schedule, or paste a letter and let AI pick out the steps. Nothing AI finds counts until they confirm it. When a fact changes, the order is worked out again and the change is explained.
- **Works on paper and without JavaScript.** The guides answer from the server and print as checklists. They ask for no name, and answers are not stored unless the person saves the route.

## How it works

```text
Confirmed Facts → Dependency Graph → Route Engine → Route
```

The Route Engine is deterministic and is the only part that decides order. AI reads documents and proposes facts. It never confirms one and never orders a step. Every fact that affects a route keeps a record of where it came from, and every route version is kept so a change can be explained later.

State rules live in versioned rulebooks. A weekly check opens an issue when a rule is more than 90 days past its last reading.

The decisions are written down: [deterministic routing](docs/05-decisions/ADR-002-deterministic-route-engine.md), [what AI may not do](docs/05-decisions/ADR-003-ai-trust-boundary.md), [confirmed facts](docs/05-decisions/ADR-004-confirmed-fact-trust-model.md), [verified rules](docs/05-decisions/ADR-007-verified-rules-and-planner.md).

## Running in production

- Sign-in is by single-use email link, built so mail scanners cannot spend it.
- Each pull request runs unit, integration and browser tests, CodeQL, Semgrep, a secret scan, a dependency scan and a license check.
- Production is checked every 15 minutes. A weekly drill backs up a test database, restores it, and confirms that a deleted account stays deleted.

## Stack

TypeScript, Next.js, Postgres on Neon with Drizzle, Auth.js, Resend, Groq, Vercel, Vitest, Playwright. A pnpm workspace: `apps/web` is the site, `packages/core` is the engine, rulebooks and database, and `docs/` is the specification.

## Run it

```bash
pnpm install
pnpm --filter @pathfinder/core db:migrate
pnpm dev
```

Required environment variables (set in `apps/web`'s environment or a root
`.env.local`; production values live in Vercel project settings, never in
the repository):

| Variable | Purpose |
|---|---|
| `POSTGRES_URL` (or `DATABASE_URL`) | Postgres connection string |
| `AUTH_SECRET` | NextAuth session encryption (`openssl rand -base64 32`) |
| `AUTH_URL` | Canonical origin the sign-in email links to. Origin only — a path segment moves every auth route. Production: `https://pathfinder.windwardline.com` |
| `RESEND_API_KEY` | Magic-link sign-in email delivery |
| `AUTH_RESEND_FROM` | Verified sender address for sign-in email |
| `GROQ_API_KEY` | AI fact extraction (optional — the app degrades gracefully) |
| `GROQ_MODEL` | Optional model override (default `openai/gpt-oss-120b`) |

`pnpm typecheck`, `pnpm lint` and `pnpm test` are the local gates. Start with the [documentation index](docs/00-governance/documentation-index.md) and the [contributing guide](docs/06-development/contributing.md) before changing anything.

## License

All rights reserved. Pathfinder is proprietary; no permission to use, copy, modify, or distribute the repository is granted without prior written permission. See [LICENSE](LICENSE).
