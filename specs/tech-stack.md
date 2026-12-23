# Tech stack

What the app is built with, and the harness rules that follow from it. Every choice and rule here is Decided; the open questions are vendors, chosen in the deployment story. Library facts and pins are as of **2026-11-27** (checked against the npm registry); re-check versions and maintenance status before changing a pin.

**Status:** **Decided** (confirmed by the owner, recorded in `decisions.md`) · **Proposed** (recommended, awaiting the owner's confirmation) · **Open** (needs a decision, see Open questions).

## Architecture

- **ST-1** *(Decided, D-31)* One TypeScript monorepo: a React SPA (`apps/web`), a separate Node API server (`apps/api`), and shared packages `date-engine`, `planting-calculations` and `schemas`. Postgres. The SPA → API boundary is kept; no full-stack framework that renders on the server. Each app and package is created by its first story, with real code; there are no placeholders.
- **ST-2** *(Decided, D-31)* `date-engine` and `planting-calculations` are pure (DE-0.1) and run unchanged in the browser (live preview, DE-12) and on the server (validation and saving). One copy, one set of test vectors.
- **ST-3** *(Decided, D-32)* **Thin handlers.** An HTTP handler parses and validates input, calls domain code, and returns the result. Business rules, permissions (`can()`), the date engine and queries live outside the HTTP layer, and domain code never imports the HTTP framework. This keeps the framework choice reversible.

Data flow, for orientation:

```
Browser: React SPA (Vite build), served from the same origin as the API   [ST-12]
  start-up: no native Temporal? → load temporal-polyfill/global (Safari, iOS)   [D-35]
  TanStack Router (/farms/:farmId/…, /invite#<token>, typed search params)
  TanStack Query → Hono typed client ──HTTPS/JSON to /api, session cookie──┐
  date engine + planting calculations (live preview, DE-12)                │
  photo: resize + re-encode → signed PUT ──▶ object storage (S3 API)       │  [ST-21]
         display ◀── signed GET URLs (from API responses) ──              │  [ST-20]
                                                                           ▼
api entry point (Node 26, @hono/node-server)                              [ST-13]
  /api/auth/* → Better Auth: sign-in, sign-out, password reset, sessions;
                public sign-up disabled                                   [D-34, D-38]
  /api/*: request log → session → farm scope (INV-1)
     → Zod validation (packages/schemas)
     → domain code: can(), date engine, planting calculations, invites,
       photo slots and confirms (S3 client: sign, HEAD, read header),
       Drizzle queries → pg pool → Postgres 18                            [D-33, ST-15]
     → queue jobs (pg-boss, same Postgres, same transaction)              [ST-17]
worker entry point (same build)                                           [ST-13]
  pg-boss → invite jobs: create token, store hash, commit                 [INV-22]
          → render template → Mailer → SMTP (nodemailer)                  [ST-19]
          → Mailpit (local, CI) / email provider (OQ-10)
  pg-boss cron → daily sweep of unreferenced storage objects              [ST-22]
migrate step (separate deploy step, before new code starts)               [ST-14]

Checks on each change: `pnpm check`, locally and as the one required CI job   [ST-23–ST-26]
  Prettier → Oxlint (+ type-aware rules, ST-4–ST-6) → lint self-test (ST-25)
  → tsc (TypeScript 7) → Vitest (native and polyfilled Temporal, ST-11)
  → (once the SPA exists) Playwright (Chromium + WebKit) against a throwaway
    Postgres, reading emails from Mailpit → PR; a human merges
```

## Choices

| Layer | Choice | Pin | Status | Notes |
|---|---|---|---|---|
| Language | TypeScript everywhere | – | Decided (D-31) | |
| Database | **Postgres 18**, everywhere (ST-15) | `postgres:18.7` image locally | Decided (D-31, D-36) | 19 (released 2026-11-19) later, as a dependency story once the host supports it |
| HTTP framework | **Hono 4** (exact pin; 5 is a release candidate, 5.0.0-rc.1) | `hono` 4.13.21, `@hono/node-server` 2.1.11 | Decided (D-32) | Typed client for the SPA, inferred from routes (no codegen) |
| ORM / migrations | **Drizzle 0.45**, SQL-style query builder only (not the relational query API) | `drizzle-orm` 0.45.4, `drizzle-kit` 0.31.11 | Decided (D-33) | Migrations are generated SQL, reviewed in PRs, run by the migrate step (ST-14). Upgrade to 1.0 as one dedicated story once it's stable |
| Database driver | **node-postgres** | `pg` 8.23.1 | Decided (D-33) | Shared with pg-boss: one driver, one pool configuration |
| Auth | **Better Auth, identity only**: core email + password (sign-in, sign-out, password reset, sessions). Public sign-up disabled (`emailAndPassword.disableSignUp`); verification identifiers stored hashed (`verification.storeIdentifier: "hashed"`). No plugins (ST-10) | `better-auth` 1.7.28 | Decided (D-34, D-38) | Farm, Membership, Invite, NewFarmInvite, roles and `can()` are ours. Accounts are created by our accept endpoints through Better Auth's server API (INV-23); the auth story proves this works with sign-up disabled. `requireEmailVerification` stays off: no unverified account can exist |
| Temporal polyfill | **`temporal-polyfill`** (FullCalendar), loaded by the SPA only when `globalThis.Temporal` is missing | `temporal-polyfill` 1.0.8 | Decided (D-35) | ISO calendar only (`temporal-polyfill/global`, not `/full`). Tests force it with `temporal-polyfill/implementation` (ST-11) |
| Hosting | Long-running `api` and `worker` processes, same-origin SPA, separate migrate step (ST-12–ST-14) | – | Decided (D-36) | Vendor chosen in a deployment story: OQ-9 (lean: Render) |
| Local and CI environments | Docker Compose (Postgres 18, Mailpit, and an S3-compatible server once photos land) locally; a throwaway Postgres per CI run; no preview environments in the first harness (ST-16) | `postgres:18.7`, `axllent/mailpit:v1.34.0` | Decided (D-36, D-39) | |
| Email | Sent by the worker from queued jobs (ST-17), over **SMTP with nodemailer** to Mailpit or the provider (ST-19); templates are TypeScript functions | `nodemailer` 10.6.1 | Decided (D-37) | V1 emails: invite, new-farm invite, password reset. Provider: OQ-10 (lean: Postmark). React Email revisited with digests (Later) |
| Object storage | **S3 API** through the AWS SDK, against whichever store the configuration names; private bucket (ST-20–ST-22) | `@aws-sdk/client-s3`, pinned at the photo story | Decided (D-39) | Vendor: OQ-11 (lean: Cloudflare R2). Local server: Garage or SeaweedFS, chosen in the photo story (not MinIO, archived; not LocalStack, which needs an account token since March 2026) |
| API description | **No OpenAPI for now** | – | Decided (D-40) | Revisit when a third party needs our HTTP API; `hono-openapi` (1.6.0, works with Hono 4) adds descriptions to existing routes |
| Repository and CI | **GitHub**, a **public** repository on the free plan (`josephkane/harvesterhelper`); **GitHub Actions** (ST-23, ST-24, ST-26) | `actions/checkout` v7.0.1, `actions/setup-node` v7.1.0, `pnpm/action-setup` v6.1.1, each by commit | Decided (D-41) | No license for now. If the repo goes private, upgrade to GitHub Pro (or a Team organization) at the same time |
| Specs | **The repo's `specs/` folder is the source of truth**; the claude.ai Project holds a mirror | – | Decided (D-43) | Spec changes go through PRs like code |
| Runtime | Node 26 | 26.13.1 (`.nvmrc`) | Decided (D-42) | LTS since 2026-10-28, supported to 2029-04-30; Temporal enabled by default |
| Compiler | **TypeScript 7 only** | `typescript` 7.0.2 | Decided (D-42) | No TypeScript 6 alongside it: Oxlint's type-aware rules run on TypeScript 7. Upgrade to 7.1 (beta since 2026-10-20) as a dependency story once stable |
| Dates | `Temporal.PlainDate` for dates, `Temporal.PlainMonthDay` for frost dates | – | Decided (D-42) | Types from TypeScript's `esnext.temporal` lib (type-checks on 7.0.2). Safari, incl. iOS, has no stable Temporal: D-35 |
| Schemas / validation | Zod, in `packages/schemas` | `zod` 4.6.7 | Decided (D-42) | API schemas are written by hand, not generated from tables (D-33). Shared by API validation, SPA forms, later MCP tool inputs (the MCP TypeScript SDK 1.32.2 accepts Zod 3.25 or 4) |
| Request validation | `@hono/zod-validator` | 0.9.1 | Decided (D-42) | |
| IDs | `uuid` primary keys, generated by Postgres `uuidv7()` | – | Decided (D-42) | Postgres 18 (ST-15). Farm IDs appear in every URL (INV-1); sequential integers are guessable. Better Auth configured for UUIDs; confirm in the auth story that Postgres generates them |
| Background jobs | pg-boss (Postgres-backed, cron schedules, no Redis); jobs queued inside the caller's transaction via its `db` option | `pg-boss` 12.39.0 | Decided (D-42) | V1 uses: email delivery with retries (ST-17), the daily storage sweep (ST-22). Runner-up: Graphile Worker 0.18 |
| Logging | pino, structured | `pino` 10.4.0 | Decided (D-42) | Hono has no built-in structured logger |
| Frontend | React + Vite, as a SPA | `react` 19.3.1, `vite` 8.3.8 | Decided (D-42) | |
| Routing | TanStack Router | 1.170.46 | Decided (D-42) | Typed, validated URL search params (bed timeline range and plot filter) |
| Server state | TanStack Query | 5.108.4 | Decided (D-42) | |
| Styling | Tailwind, with design tokens (SC-3) | `tailwindcss` 4.3.5 | Decided (D-42) | |
| Map editor, bed timeline | SVG rendered by React | – | Decided (D-42) | Canvas library only if performance demands it |
| Monorepo | pnpm workspaces, with a catalog holding every exact pin (`catalogMode: strict`) | `pnpm` 12.23.0 | Decided (D-42) | `minimumReleaseAge: 1440` (one day) stated explicitly; exceptions for security patches listed by exact version (ST-7). No build orchestrator until builds get slow |
| Unit tests | Vitest; every test-vector table runs as data via `test.each` | `vitest` 5.1.1 | Decided (D-42) | Two projects: `temporal-native` and `temporal-polyfill` (ST-11) |
| End-to-end tests | Playwright, Chromium and WebKit projects | `@playwright/test` 1.65.1 | Decided (D-42) | Added with the SPA's first story. WebKit exercises the polyfill as Safari does (ST-11) |
| Lint | **Oxlint**, with type-aware rules | `oxlint` 1.95.0, `oxlint-tsgolint` 7.0.2008 | Decided (D-42) | ST-4–ST-6 run on it and are proven by the lint self-test (ST-25). Custom JS rules (ST-5) are still alpha in Oxlint; fallback is a script check. Rejected: ESLint 10 + typescript-eslint (needs TypeScript 6 beside 7), Biome 2 |
| Format | Prettier, except Markdown (ST-28) | `prettier` 3.10.1 | Decided (D-42) | Oxc's formatter (oxfmt) is beta; revisit later |

## Harness rules from the stack

- **ST-4** *(Decided, D-42)* No `Date`, clock (`Temporal.Now`), randomness or I/O in `date-engine` and `planting-calculations` (DE-0.1, DE-0.2). Enforced by Oxlint's `no-restricted-globals`, `no-restricted-properties` and `no-restricted-imports`, proven by the lint self-test (ST-25).
- **ST-5** *(Decided, D-42)* No comparing role names outside the roles module (`src/domain/roles.ts`) (SC-14). Enforced by a custom Oxlint JS rule (`tools/oxlint-plugin`), proven by the lint self-test.
- **ST-6** *(Decided, D-42)* Domain code and shared packages may not import the HTTP framework (ST-3). Enforced by Oxlint's `no-restricted-imports`, proven by the lint self-test.
- **ST-7** *(Decided, D-42)* **Version discipline.** Exact version pins, held in the pnpm catalog; each library's docs for the pinned version kept in the repo for agents to read; the lockfile changes only in stories that are explicitly about dependencies, or as a story's Dependencies section allows (harness HR-9.6, D-48). A security advisory for a pinned dependency gets its own dependency story at once, ahead of other work. The same applies to Docker images (exact tags) and GitHub Actions (commit SHAs) (ST-26).
- **ST-8** *(Decided, D-42)* **Data fixes.** Until the internal admin exists (v1-scope, Later), production data is changed only by a reviewed script merged through a PR. No database GUI against production. Support's new-farm invites (SC-11) use the same path: a reviewed command.
- **ST-9** *(Decided)* Engines are named specifically: **date engine**, never "engine", in code, packages and prompts (glossary).
- **ST-10** *(Decided, D-34, D-38)* **Auth surface.** Better Auth runs with its core email-and-password features only, with public sign-up disabled and verification identifiers stored hashed. Enabling any Better Auth plugin, public sign-up, or any sign-in method beyond SC-10 needs a decision first. Farms, memberships, roles and invites live in our tables and are never stored in Better Auth's.
- **ST-11** *(Decided, D-35)* **Temporal, native and polyfilled.** Domain packages use the global `Temporal` and never import a polyfill. Every `date-engine` and `planting-calculations` test vector runs twice: on Node's native Temporal, and with `globalThis.Temporal` replaced by `temporal-polyfill/implementation` in a test setup file. The SPA installs `temporal-polyfill/global` at its entry point before any domain code runs, and end-to-end tests include a WebKit project.
- **ST-12** *(Decided, D-36)* **Same origin.** The SPA is served at `/`, the API under `/api`, Better Auth under `/api/auth`. The SPA calls the relative `/api`; the API has no CORS configuration. (The storage bucket is a different origin and has its own CORS rule: ST-21.) Whether the API serves the built SPA or the host routes `/api` is a deployment choice.
- **ST-13** *(Decided, D-36)* **Two entry points.** `api` and `worker` are separate entry points over the same domain code, both long-running Node processes. No serverless functions. Whether they run as one service or two is a deployment setting, not a code change.
- **ST-14** *(Decided, D-36)* **Migrations are a deploy step.** A separate `migrate` command applies migrations before new code starts. The `api` and `worker` never migrate on start.
- **ST-15** *(Decided, D-36)* **Postgres 18 everywhere**: local, CI and production run the same major version. A major upgrade is its own dependency story, done everywhere at once.
- **ST-16** *(Decided, D-36, D-39)* **Environments.** Locally, Docker Compose runs Postgres 18 and Mailpit, plus an S3-compatible server (Garage or SeaweedFS) from the photo story on. Each CI run creates a throwaway Postgres, applies every migration from empty, and runs the tests against it. No per-PR preview environments in the first harness; revisit with OQ-9.
- **ST-17** *(Decided, D-37)* **Email goes through the queue.** Request code never sends email; it queues a job, in the same transaction as the rows the email is about when there are any (pg-boss's `db` option), and the worker renders and sends it. Better Auth's email hooks only queue. This also keeps response times from revealing whether an account exists.
- **ST-18** *(Decided, D-37)* **No raw tokens at rest.** Our invite tokens are created by the worker at send time (INV-22); invite job payloads carry only IDs. The password-reset job carries Better Auth's link, so email queues delete completed jobs within a minute (pg-boss `deleteAfterSeconds` > 0; 0 means never delete) and keep failed and waiting jobs no longer than their retries need; the email story checks pg-boss's settings cover every state. Better Auth stores its verification identifiers hashed.
- **ST-19** *(Decided, D-37)* **One email path.** SMTP through nodemailer, to Mailpit locally and in CI and to the provider in production; no provider SDK. Templates are TypeScript functions returning subject, plain text and HTML (a plain-text part always), with snapshot tests. End-to-end tests read emails through Mailpit's API and follow their links. Mailpit's version is pinned and it listens on localhost only.
- **ST-20** *(Decided, D-39)* **Private storage.** The bucket is private; no object has a public URL. The API includes short-lived signed GET URLs for photos in its responses, issued after the same farm-scope and `can()` checks as the record they belong to. Signatures expire on rounded hour boundaries, so a photo's URL stays the same within the hour and browsers can cache it.
- **ST-21** *(Decided, D-39)* **Uploads.** The browser **always** re-encodes the image as JPEG or WebP, even when it's already within the limits, resizing it when needed: profile photos to at most 512 px on the longest side and 1 MB, aerial photos to at most 8192 px and 25 MB. Re-encoding strips all metadata (GPS, capture time, device details, embedded thumbnails that may show an uncropped original) and applies the photo's orientation to its pixels, so the stored pixel grid, and the dimensions calibration uses (INV-21), match what's on screen. Colors are converted to sRGB (accepted; revisit for field photos). The SPA asks the API for an upload slot; after the capability check, the API picks a new key under `farms/{farmId}/…` (never reusing or overwriting one) and returns a signed PUT URL, valid about 10 minutes, with the exact content type and length in the signature. The browser uploads directly to storage; the API never handles the bytes. On confirm, the API checks the stored object's size and type, reads the image's real dimensions from its header, and only then saves the key and dimensions on the record. The bucket's CORS rule allows PUT and GET from our origin only. Signed PUT (not signed POST forms) because Cloudflare R2 doesn't support POST uploads.
- **ST-22** *(Decided, D-39)* **Deleting stored objects.** Only the worker's daily sweep deletes objects: those older than a day that no row references. It finds references through one registry listing every column that holds an object key, so a new photo-holding table is one registry entry. Nothing else deletes from storage, which keeps copied-forward layouts (which share a key) and never-confirmed uploads correct with one rule.
- **ST-23** *(Decided, D-41)* **The PR gate.** The repository is on GitHub, public, on the free plan. A ruleset on `main` requires a pull request, requires the CI checks to pass, and blocks force-pushes and deletion; no one, agent or human, has a bypass. Merging is a human action until a decision changes it. If the repository ever goes private, it moves to GitHub Pro (or a Team organization) in the same step, because rulesets on private repositories aren't enforced on the free plan.
- **ST-24** *(Decided, D-41)* **CI on a public repository.** GitHub Actions runs the checks on every PR. Workflows keep the default read-only `GITHUB_TOKEN` and declare any extra permission explicitly; `pull_request_target` is never used; workflows from outside contributors need approval before they run. Secret scanning and push protection are on. Superseded runs on the same PR are cancelled, and pnpm and Playwright browser caches keep runs fast. The repository has no license until one is chosen deliberately.
- **ST-25** *(Decided, D-44)* **The lint rules are tested.** `tools/lint-selftest/fixtures/` holds files that break each project lint rule, and `expected.json` lists what Oxlint must report on them (and what it must not report on the roles module). `pnpm check` runs it, so weakening or deleting a rule in `.oxlintrc.json` fails CI instead of passing silently. A new project lint rule ships with its fixture.
- **ST-26** *(Decided, D-44)* **One command, one required check.** `pnpm check` (format check, lint, lint self-test, typecheck, tests) is what runs locally, in agent loops and in CI. CI is one workflow whose job `checks` runs it, after the specs rule for story branches (harness HR-24); that job is the required check in the ruleset (ST-23). Every app and package has a `typecheck` script, exactly `tsc -p tsconfig.json`: `pnpm -r typecheck` silently skips a package without one, so a test fails instead. The required check is always the one named `checks`: later steps (e.g. end-to-end tests) run inside it or in jobs it depends on, never as new required checks. If `checks` comes to depend on other jobs, it must fail when any of them failed, was skipped or was cancelled. Third-party actions are pinned to commit SHAs, with the release in a comment, and checkout doesn't keep credentials.
- **ST-27** *(Decided, D-44)* **TypeScript without a build step.** Node 26 runs `.ts` files directly (built-in type stripping, stable since Node 25.2 and 24.12): the tools now, and the `api`, `worker` and `migrate` entry points when they land (the API's first story proves it). Type stripping doesn't type-check; `tsc` in `pnpm check` does. Workspace packages export their `src/*.ts` files; only the SPA is bundled (Vite). So `tsconfig.base.json` sets `erasableSyntaxOnly` (no enums, namespaces or constructor parameter properties; use `as const` objects and union types) and `verbatimModuleSyntax` (type-only imports use `import type`), and relative imports carry the `.ts` extension. Pure packages (`date-engine`, `planting-calculations`) get no Node or DOM types (their own `tsconfig.json`, a harness file: harness HR-15.3, D-48), so Node and browser APIs (including `console`) don't even type-check there, a second line behind ST-4.
- **ST-28** *(Decided, D-44)* **Markdown is left as written.** Prettier formats code and config but not `*.md`: it re-pads whole tables on any edit, which would bury a one-cell spec change in a noisy diff (measured on `domain-model.md`: a one-cell edit is a 2-line diff as typed, 16 lines once Prettier re-pads the table). Tables are written unpadded (`| a | b |`).
- **ST-29** *(Decided, D-49)* **Names in code.** A name is spelled the same in the specs, in TypeScript and in JSON over the API: field, function and variable names and enum-like values are camelCase (`greenhouseDays`, `frostRuleDate`, `inGround`, `afterPreviousPlanting`), and glossary terms become names word for word (frost-rule date → `frostRuleDate`). Codes (warnings, validation errors) are UPPER_SNAKE (`TOO_EARLY`). Database columns are the only snake_case names: Drizzle's `casing: "snake_case"` option produces them from the camelCase names (`greenhouseDays` → `greenhouse_days`), so nobody converts by hand and hand-written SQL (migrations under review, ST-8 data fixes) needs no quoting; the database story confirms the option covers drizzle-kit's generated migrations on the pinned versions. Names owned outside the project keep their spelling (GitHub's `pull_request_target`; the auth library's own columns, checked in the auth story). Workspace packages are named `@harvesterhelper/<directory>` (e.g. `@harvesterhelper/date-engine`) and export `src/index.ts` (ST-27).

## Open questions

- ~~**OQ-1**~~ Resolved → D-33 (Drizzle 0.45, SQL-style builder, node-postgres).
- ~~**OQ-2**~~ Resolved → D-34, ST-10 (Better Auth for identity only; our own Farm / Membership / Invite / capabilities).
- ~~**OQ-3**~~ Resolved → D-35, ST-11 (`temporal-polyfill`, loaded only when needed; vectors tested both ways).
- ~~**OQ-4**~~ Resolved → D-36, ST-12–ST-16 (process shape, same origin, migrate step, Postgres 18, environments). The vendor moved to OQ-9.
- ~~**OQ-5**~~ Resolved → D-37, ST-17–ST-19 (queued email, tokens created at send time, SMTP, TypeScript templates, Mailpit) and D-38 (invite-only accounts). The provider moved to OQ-10.
- ~~**OQ-6**~~ Resolved → D-39, ST-20–ST-22 (private bucket, signed URLs, browser-side re-encoding, confirmed uploads, sweep-only deletion) and domain-model INV-27 (replacing an aerial photo). The vendor moved to OQ-11.
- ~~**OQ-7**~~ Resolved → D-40 (no OpenAPI for now).
- ~~**OQ-8**~~ Resolved → D-41, ST-23, ST-24 (GitHub, public repository, GitHub Actions, enforced PR gate, human merges).
- **OQ-9** **Hosting vendor**, chosen in the deployment story. Lean: **Render** (web service, background worker and static site in one place; Postgres with point-in-time recovery; configuration as code in the repo). Criteria: point-in-time recovery, a long-running worker, same-origin routing (ST-12), configuration as code, a US region. Decide then whether per-PR preview environments join the harness (ST-16). Re-check prices and plans at the time; they changed during 2026.
- **OQ-10** **Email provider**, chosen in the deployment story (it needs the domain's SPF, DKIM and DMARC records). Lean: **Postmark** (separate infrastructure for transactional and bulk mail, which protects invites and password resets once digests start). Alternatives: Resend (free tier, good developer experience), Amazon SES (cheapest at volume, more deliverability work). Switching is a configuration change (ST-19).
- **OQ-11** **Object storage vendor**, chosen in the deployment story. Lean: **Cloudflare R2** (S3 API; has historically charged nothing for downloads, which suits an image-heavy app; re-check pricing then). Criteria: S3 API with signed PUT including content length, bucket CORS rules, a US region. The host's own offering doesn't decide it (Render offers disks, not an S3 API). Switching is a configuration change (ST-21).
