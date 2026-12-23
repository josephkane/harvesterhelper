# Agent instructions

For every coding agent working in this repository (Claude Code reads this file through `CLAUDE.md`). If your prompt gives you an agent role, implementer or reviewer, its instructions add to these.

## What this is

Harvester Helper: a farm planning web app for market gardeners and small tractor-scale farmers. A TypeScript monorepo: a React single-page app, a Node API, and shared pure packages for the date engine and planting calculations. Postgres.

## The specs are the source of truth

`specs/README.md` explains the files, the IDs and the conventions. Read it first, then:

- **Read whole:** `specs/glossary.md`, and each behavior spec your task cites (`date-engine.md`, `domain-model.md`, `planting-calculations.md`, `v1-scope.md`).
- **Look up by ID, don't read whole:** `specs/decisions.md` (D-n), `specs/tech-stack.md` (ST-n) and `specs/harness.md` (HR-n). They're long. Search for the ID (`DE-5.1`, `ST-27`) and read that entry.

Then follow these:

- Use the glossary's words exactly, in code, UI copy and commit messages. The date engine is always "date engine", never "engine". Support is "support", never "operator".
- Spell a name in code as the specs spell it: camelCase, with UPPER_SNAKE for codes (ST-29).
- A test vector's expected values come from the spec, never from running the code. Each vector becomes a test named after it ("DE vector 6").
- Every field in the data model has a purpose in `specs/domain-model.md`. Don't add a field without one.
- A decision is reopened only with new information.

## When the specs don't answer

If you meet an open question (`OQ-n`), a contradiction, or anything the specs don't decide, stop and ask. Don't guess, and don't pick the likelier reading and carry on. Choices the specs leave to you on purpose, such as the internal shape of a package, are yours to make.

## Commands

| Command | What it does |
|---|---|
| `pnpm check` | What CI runs, along with a check that story branches leave `specs/` alone (HR-24): format check, lint, lint self-test, typecheck, tests |
| `pnpm test` | Vitest; every test runs twice, on native and on polyfilled Temporal (ST-11). `pnpm test <path>` runs part of it |
| `pnpm format` | Format the code with Prettier. Markdown is left as written (ST-28) |
| `pnpm install` | Install dependencies |
| `docker compose up -d` | Local Postgres 18 and Mailpit (ST-16) |

## Hard rules

- **Pure packages (ST-4).** `packages/date-engine` and `packages/planting-calculations` use no `Date`, clock (`Temporal.Now`), randomness or I/O. "Today" is passed in.
- **Capabilities, not roles (ST-5, SC-14).** Check permissions with `can(user, farm, capability)`. Only the roles module names roles.
- **Thin handlers (ST-3, ST-6).** HTTP handlers validate, call domain code and return. Domain code and shared packages never import Hono.
- **Dependencies (ST-7, HR-9.6).** Add only what the story's Dependencies section names, from the catalog in `pnpm-workspace.yaml`. Never add to the catalog, or upgrade or remove a dependency, unless that is the story.
- **Harness files (HR-15.3).** Never change lint, type, test, CI or agent configuration to make a check pass. Change one only where the story's Harness changes section, or the owner, says to.
- **Git (HR-14, ST-23).** Commit to the branch you're on. Don't push, open or merge a pull request, or switch branches, unless the owner asks for it in this session. Only the owner merges.
- **Secrets.** Never commit secrets or real `.env` files. This repository is public.
