# Harvester Helper

A farm planning web app for market gardeners and small tractor-scale farmers: lay out plots and beds, plan successions with a date engine that follows frost dates, and run the season from a phone in the field.

Status: specs complete, building the harness. Nothing runs yet.

- **What it does and why:** [`specs/`](specs/README.md). Start with `specs/README.md`.
- **How it's built:** [`specs/tech-stack.md`](specs/tech-stack.md).
- **How agents work here:** [`AGENTS.md`](AGENTS.md).

## Getting started

Requires Node 26.13.1 (see `.node-version`; a version manager such as fnm or mise reads it), pnpm 12.23.0 (`npm i -g pnpm@12.23.0`; Node 25 and later no longer ship Corepack) and Docker.

```sh
pnpm install
pnpm check            # format, lint, lint self-test, typecheck, tests
docker compose up -d  # Postgres 18 and Mailpit, for the stories that need them
```

## Layout

```
specs/                 the source of truth (requirements, decisions, test vectors)
apps/                  web (React SPA) and api (Hono), added by their first stories
packages/              date-engine, planting-calculations, schemas, added by their first stories
tools/oxlint-plugin/   project lint rules (ST-5)
tools/lint-selftest/   fixtures proving every project lint rule still fires
tools/test/            Vitest setup: native and polyfilled Temporal (ST-11)
```

All rights reserved: no license has been chosen yet.
