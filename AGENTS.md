# Agent instructions (v0)

For every coding agent working in this repository (Claude Code reads it through `CLAUDE.md`). This is a first version: the harness design session will expand it with hooks, skills and subagent roles. Keep it short; put detail in `specs/`.

## What this is

Harvester Helper: a farm planning web app for market gardeners and small tractor-scale farmers. A TypeScript monorepo: a React single-page app, a Node API, and shared pure packages for the date engine and planting calculations. Postgres.

## The specs are the source of truth

- Read `specs/README.md` first: it explains the IDs and conventions.
- Before working on a story, read the specs it cites. Cite requirement IDs (`SC-`, `INV-`, `DE-`, `PC-`, `ST-`) in commits and PRs.
- Use the words in `specs/glossary.md` exactly, in code, UI copy and prompts. The date engine is always "date engine", never "engine". Support is "support", never "operator".
- `specs/decisions.md` says why things are the way they are. Don't propose changing a decision without new information.
- If you hit an open question (`OQ-n`) or anything the specs don't decide, **stop and ask**. Don't guess.
- Every field in the data model needs a purpose in `specs/domain-model.md` (see `specs/README.md`, Field purposes). Don't add a field without one.
- A calculation's test vectors are its definition of done: each one becomes a test.

## Commands

| Command | What it does |
|---|---|
| `pnpm install` | Install dependencies (Node version in `.nvmrc`; pnpm version in `package.json`) |
| `pnpm check` | Everything CI runs: format check, lint, lint self-test, typecheck, tests. Run before every push |
| `pnpm format` | Format the code with Prettier (Markdown is left as written) |
| `pnpm test` | Vitest; every test runs twice, on native and on polyfilled Temporal (ST-11) |
| `docker compose up -d` | Local Postgres 18 and Mailpit (ST-16) |

## Hard rules

- **Pure packages (ST-4).** `packages/date-engine` and `packages/planting-calculations` use no `Date`, clock (`Temporal.Now`), randomness or I/O. "Today" is passed in.
- **Capabilities, not roles (ST-5, SC-14).** Check permissions with `can(user, farm, capability)`. Only the roles module names roles.
- **Thin handlers (ST-3, ST-6).** HTTP handlers validate, call domain code and return. Domain code and shared packages never import Hono.
- **Lint rules are part of the spec.** Never weaken `.oxlintrc.json` or the lint self-test (`tools/lint-selftest`) to make a change pass; if a rule is wrong, stop and ask.
- **Dependencies (ST-7).** Versions are pinned exactly in the catalog in `pnpm-workspace.yaml`. Add only the catalog packages your story's Dependencies section names (HR-9.6); never add to the catalog, remove or upgrade a dependency unless the story is explicitly about dependencies. `pnpm-lock.yaml` changes only for those packages, or for the importer entry of a workspace package your story creates.
- **Git (ST-23).** Work on a branch, open a PR, let CI run. Never push to `main`, never force-push a shared branch, never merge: a human merges.
- **Secrets.** Never commit secrets or real `.env` files. This repository is public.
