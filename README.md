# Harvester Helper

A farm planning web app for market gardeners and small tractor-scale farmers: lay out plots and beds, plan successions with a date engine that follows frost dates, and run the season from a phone in the field.

Status: specs complete, harness built. No app code yet: the first story comes next.

- **What it does and why:** [`specs/`](specs/README.md). Start with `specs/README.md`.
- **How it's built:** [`specs/tech-stack.md`](specs/tech-stack.md).
- **How agents work here:** [`AGENTS.md`](AGENTS.md), and [`specs/harness.md`](specs/harness.md) for the loop.
- **Running the loop by hand:** [`tools/loop/runbook.md`](tools/loop/runbook.md).

## Getting started

Requires Node 26.13.1 (see `.nvmrc`, which nvm and fnm read; CI reads it too), pnpm 12.23.0 (`npm i -g pnpm@12.23.0`; Node 25 and later no longer ship Corepack) and Docker.

```sh
pnpm install
pnpm check            # format, lint, lint self-test, typecheck, tests
docker compose up -d  # Postgres 18 and Mailpit, for the stories that need them
pnpm hooks:install    # once per machine: the push check (HR-22)
```

## Layout

```
specs/                 the source of truth (requirements, decisions, test vectors)
apps/                  web (React SPA) and api (Hono), added by their first stories
packages/              date-engine, planting-calculations, schemas, added by their first stories
tools/guard/           the push check, the edit guard and CI's specs rule (HR-20 to HR-25)
tools/loop/            the runbook, role instructions and schemas (HR-8, HR-32, HR-34)
tools/oxlint-plugin/   project lint rules (ST-5)
tools/lint-selftest/   fixtures proving every project lint rule still fires
tools/test/            Vitest setup: native and polyfilled Temporal (ST-11); checks on the workspace
.agents/skills/        skills, for Codex; .claude/skills links to them, for Claude Code (HR-29)
```

All rights reserved: no license has been chosen yet.
