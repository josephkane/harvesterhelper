# Harness and loop

How a story becomes merged code: who does each step (you, the orchestrator, the implementer, the reviewer, CI), where the state of the work lives, and where the loop stops to ask a human. The tools and checks the loop relies on are in `tech-stack.md` (ST-n); this file defines the loop itself. Facts about tools and plans are as of **2026-12-03**.

## The loop

```
 Shortcut         Orchestrator             Implementer            GitHub CI    Reviewer              Owner
 ────────         ────────────             ───────────            ─────────    ────────              ─────
 Ready ──────────▶ pick sc-12
 In Progress ◀──── move it
                   git worktree add
                   branch sc-12/<slug>
                   pnpm install --frozen-lockfile
                   hand over the brief ──▶ read specs
                                           plan
                                           tests from vectors (red)
                                           implement (green)
                                           pnpm check, commit
                   ◀── handoff (JSON) ──── status, PR description
                   push (pnpm check hook)
                   open draft PR ───────────────────────────────▶ checks
                   ◀── red: the log ──────────────────────────────
                   resume the session ──▶ fix (≤3 tries)
                                                                  green
                   new checkout, install ──────────────────────────────────▶ fresh context:
                                                                             story + specs + diff,
                                                                             may run scratch tests
                   ◀── verdict (JSON) ──────────────────────────────────────
                   post it as a PR review
                   changes requested:
                   resume the session ──▶ fix (after review 1; 2 reviews max)
 In Review ◀────── approved: mark ready, summary ───────────────────────────────────────▶ read summary,
 Done ◀──────────────────────────── (Shortcut's GitHub integration) ◀─────────────────── merge
                   remove the worktree, record the run

 At any point: an open question ──▶ the agent returns needs_owner (or gave_up); on that, or at a
 bound, the orchestrator comments on the story, moves it to "Needs you", and stops
```

- **HR-1 Unit of work.** One story = one branch = one worktree = one PR. Never two stories in one PR, never one story across several PRs. Stories are sized to fit (HR-9.9).
- **HR-2 Where state lives.** Shortcut holds where a story is: **Backlog**, **Ready**, **In Progress**, **In Review**, **Needs you**, **Done** (the free plan's single workflow, configured with these states). GitHub holds where the code is: branch, PR, checks. The orchestrator keeps nothing it can't rebuild from those two, apart from run records (`OQ-7`), which include the implementer's session ID (HR-19); after a crash it resumes by reading them.
- **HR-3 Steps.**
  - **HR-3.1 Ready.** The owner moves a story to Ready once it meets the definition of ready (HR-9).
  - **HR-3.2 Pick-up.** The orchestrator takes the oldest Ready story whose prerequisites are merged, moves it to In Progress, and creates a worktree on a new branch named `sc-<id>/<slug>` (the `sc-<id>` makes Shortcut's GitHub integration link the branch and PR to the story). It creates the worktree itself with `git worktree add`, not with an agent's own worktree option, so the same setup serves every agent, and installs dependencies in it with `pnpm install --frozen-lockfile` before any agent runs.
  - **HR-3.3 Brief.** The implementer receives the story text, the spec files it cites, `AGENTS.md` and its role instructions; nothing else, so every run starts from the same inputs.
  - **HR-3.4 Tests first.** The implementer writes the story's test vectors as tests, runs them and sees them fail, then implements until they pass. Expected values come from the spec, never from running the code.
  - **HR-3.5 Checks before push.** `pnpm check` passes before every push. The implementer runs it before handing off (HR-16), and a git hook enforces it on the orchestrator's push (`OQ-3`).
  - **HR-3.6 Draft PR.** The orchestrator pushes the branch and opens the PR as a draft, with the description from the implementer's handoff (HR-16): what changed, the requirement IDs, the test vectors covered, and anything left undone. CI runs `checks` (ST-26); on failure the orchestrator resumes the implementer's session with the log (HR-19), within HR-6's bounds.
  - **HR-3.7 Review.** Once CI is green, the reviewer reviews the PR (HR-5, HR-17) and returns a structured verdict (HR-18), which the orchestrator posts as a PR review. Findings go back to the implementer's session (HR-19), within HR-6's bounds.
  - **HR-3.8 Merge.** After approval the orchestrator marks the PR ready for review with a summary (the verdict, the number of rounds, anything unresolved) and moves the story to **In Review**. The owner reads it and merges (ST-23). Shortcut moves the story to Done when the PR merges.
  - **HR-3.9 Cleanup.** The worktree is removed, the merged branch is deleted, and the run is recorded (`OQ-7`).
- **HR-4 Escalation.** When an agent meets an open question (`OQ-n`), or anything the specs don't decide, it stops and returns `needs_owner` with its question (HR-16, HR-18). It never guesses. The orchestrator writes the question as a comment on the story and moves the story to **Needs you**. It does the same, with a summary, when a bound in HR-6 is reached, and when the implementer returns `gave_up` (HR-16), using the handoff as the summary.
- **HR-5 Two agents.** The implementer and the reviewer are different models, from different vendors (HR-12). The reviewer starts with a fresh context, works in a throwaway checkout where nothing it writes is kept and it can't push (HR-17), and never sees the implementer's reasoning or transcript. Its inputs are listed in HR-17. It checks at least: every test vector has a test whose expected values come from the spec; no rule in the specs is broken (requirements, invariants, ST rules, glossary terms, decisions); nothing was built that the story didn't ask for; no harness file was changed without being called out; `pnpm-lock.yaml` changed only as HR-9.6 allows.
- **HR-6 Bounds.** At most 3 CI-fix attempts and 2 review rounds per story, and a turn limit on every agent run (set with the runners, `OQ-6`). A review round is one review (HR-17) and, when it requests changes, the implementer's fixes to it; if the second review doesn't approve, there is no third round of fixes. Past a bound, the story goes to Needs you with a summary (HR-4). The numbers are tuned from run records (`OQ-7`).
- **HR-7 Human touchpoints.** The owner takes part at exactly three points: marking a story Ready, answering in Needs you, and merging. During Phase 0 (HR-8) a fourth is added: approving the implementer's plan before it writes code.
- **HR-8 Phases.** The loop is automated in steps, each informed by the one before:
  - **Phase 0, manual.** For the first 2–3 stories the owner runs every step in t3code from a written runbook: the implementer in one session, the reviewer in a separate, fresh one.
  - **Phase 1, scripted.** Each step becomes a script or skill the owner triggers (e.g. `loop start sc-12`, `loop review sc-12`).
  - **Phase 2, orchestrated.** An orchestrator reads Shortcut and runs the steps itself, one story at a time to start: while signed in with a Claude plan, headless runs (`claude -p`) draw from the same subscription limits as interactive use (as of the 2026-10-07 update to Anthropic's support article), so concurrency is limited by the plans, not the code.

## Definition of ready

- **HR-9** A story may be marked Ready only when it has:
  - **HR-9.1 Goal.** One or two sentences.
  - **HR-9.2 Requirements.** The requirement IDs it implements. Each exists, and none is blocked by an open question.
  - **HR-9.3 Acceptance.** The test vectors in scope, by number, or concrete examples (input → output) written in the spec. Every ID in HR-9.2 is covered by at least one.
  - **HR-9.4 Interface.** Every signature, route or schema it creates or changes that other stories will use. Shapes internal to one package are the implementer's choice.
  - **HR-9.5 Out of scope.** The neighboring requirements and test vectors it leaves for other stories.
  - **HR-9.6 Dependencies.** Exactly which catalog packages it may add, to which app or package; or "none". This is the only way a story other than a dependency story may change `pnpm-lock.yaml` (ST-7), with one exception that needs no listing: a story that creates a workspace package (ST-1) adds that package's importer entry, and nothing else, to the lockfile.
  - **HR-9.7 Harness changes.** Which harness files (HR-15.3) it may change and how; or "none". A story that creates a workspace package grants that package's `tsconfig.json` here: it extends `tsconfig.base.json`, and a pure package's adds no `types` or `lib` (ST-27). The reviewer reports any other harness change as a blocking finding (HR-18).
  - **HR-9.8 Prerequisites.** The stories that must be merged first, by Shortcut ID.
  - **HR-9.9 Size.** One PR the owner can review in about 15 minutes: typically one package or app and one behavior. A guideline, not a line count; tuned from run records (`OQ-7`).
  - **HR-9.10 Nothing undecided.** Writing the story raised no open question, or the question was settled in the spec first (HR-10).
- **HR-10 Spec gaps first.** A gap found while writing a story (a requirement with no test vector, a behavior no spec mentions) is fixed in the spec, through a spec PR, before the story is marked Ready. Agents never discover that the spec is missing something.
- **HR-11 Ready check.** The owner judges readiness by hand. From Phase 1 (HR-8), a script also checks a story's structure: every section of the template present, every cited requirement ID and test vector number existing in the specs.

**Story template.** Every story's description in Shortcut uses these headings, in this order (HR-9.1 to HR-9.8):

```markdown
## Goal
## Requirements
## Acceptance
## Interface
## Out of scope
## Dependencies
## Harness changes
## Prerequisites
```

## Roles

- **HR-12 Who does what.**
  - **HR-12.1 Implementer: Claude Code,** run headless (`claude -p`) and signed in with the owner's Claude plan. Never with `--bare`, which skips the project's hooks and doesn't use the plan's sign-in.
  - **HR-12.2 Reviewer: Codex,** run as `codex exec` with the reviewer's role instructions and an output schema (HR-18). Not the built-in `codex review`: its review targets (`--base`, `--commit`, `--uncommitted`) can't be combined with a custom prompt, so it couldn't review against requirement IDs and test vectors.
  - **HR-12.3 Orchestrator: code, no model.** Models are used only where judgment is needed: implementing and reviewing. During Phase 0 the owner is the orchestrator (HR-8).
  - **HR-12.4 Story writer: the owner,** working with Claude in chat. Not a step of the loop: the loop starts at Ready (HR-9).
  - **HR-12.5 Swap trial.** During Phase 0, one story runs with the roles swapped (Codex implements, Claude Code reviews), and its run record compares the two (`OQ-7`).
- **HR-13 Pinned models.** Each role's model and reasoning effort are set in one harness config file (location: `OQ-6`) and passed on every run, never left to a tool's default. A change is a PR, and every run record names the model (`OQ-7`). Starting pins, for the owner's Claude Pro and ChatGPT Plus plans:

  | Role | Model | Why |
  |---|---|---|
  | Implementer | Claude Sonnet 5.5 (`claude-sonnet-5-5`) | Pro's limits are shared with all of the owner's Claude use, chat included, and Opus spends them faster. |
  | Reviewer | GPT-6.2 Sol (`gpt-6.2-sol`), high reasoning | Codex estimates 17–180 local messages per 5 hours on Plus, against 6–50 for GPT-6.2 Astra. |

  During Phase 0, one story is implemented with Claude Opus 5.5 and one reviewed with GPT-6.2 Astra, to see whether the stronger model earns its cost.
- **HR-14 Credentials.** Agents hold no credentials: no GitHub or Shortcut token. Only the orchestrator pushes, opens and updates PRs, posts reviews and comments, and moves stories. Agents report through structured output: the handoff (HR-16) and the verdict (HR-18). During Phase 0, agents run on the owner's machine, where the owner's git credentials exist, so the implementer's allowlist (HR-15.1), which has no `git push`, is what keeps it from pushing. The orchestrator runs agents where no credentials can be reached (`OQ-6`).
- **HR-15 Implementer permissions.**
  - **HR-15.1 Allowlist.** It runs without permission prompts (`--permission-mode dontAsk`), so anything not allowed is denied. Allowed: reading files; editing files inside its worktree; `pnpm check`, `test`, `format`, `lint` and `typecheck`; `pnpm add` of exactly the packages HR-9.6 names; `pnpm install`, to record a workspace package the story creates in the lockfile (HR-9.6); `git status`, `diff`, `log`, `add` and `commit`.
  - **HR-15.2 Specs are read-only.** It never edits `specs/`. A spec that is wrong or incomplete goes to Needs you (HR-4, HR-10): an implementer that can edit a test vector can make any code pass.
  - **HR-15.3 Harness files.** It changes harness files only as its story's Harness changes section allows (HR-9.7). Harness files are: `AGENTS.md` and `CLAUDE.md`; `.claude/`, `.codex/` and `.agents/`; `.github/`; `tools/`; `.oxlintrc.json`, `.prettierrc.json` and `.prettierignore`; every `tsconfig*.json`, at the root and in each app and package (they hold ST-27's per-package types); `vitest.config.ts`; the root `package.json`, `pnpm-workspace.yaml` and `.nvmrc`; `docker-compose.yml`; the role instructions; and the harness config file (HR-13).
  - **HR-15.4 Enforcement.** Hooks enforce HR-15.2 and HR-15.3 (`OQ-3`), and the reviewer checks them (HR-5).
- **HR-16 Implementer done.** The implementer is done when every in-scope test vector is a passing test named after its vector, no test is skipped or marked todo, `pnpm check` passes, and the work is committed on the branch. Every run ends with a handoff matching a JSON schema (`--json-schema`):
  - `status`: `done`, `needs_owner` or `gave_up`;
  - the requirement IDs implemented;
  - each in-scope test vector and the test that covers it;
  - anything not done;
  - questions for the owner (with `needs_owner`);
  - the PR description (HR-3.6).
- **HR-17 Reviewer sandbox.** Every review runs in a new worktree at the PR's head commit, with dependencies installed by the orchestrator as in HR-3.2, in Codex's `workspace-write` sandbox with no network, and with `--ephemeral` so the session isn't saved. The reviewer may write scratch tests and run commands to show a failure. Nothing it writes is kept: the worktree is removed after the review. It has no credentials (HR-14). Its inputs are the story, the cited specs, `AGENTS.md`, its role instructions, the diff against the merge base, the PR description and the CI result. From round 2, also the previous round's findings and the implementer's replies, so it can check each one; it still starts a new session.
- **HR-18 Verdict.** The reviewer returns JSON matching a schema (`--output-schema`):
  - `verdict`: `approve`, `changes_requested`, or `needs_owner` (a gap in the spec, or a harness change the story should have allowed but didn't);
  - `findings`, each with `severity` (`blocking` or `nit`), `rule` (a requirement ID, test vector, ST or HR rule, glossary term or decision), `file`, `line`, `explanation` and `evidence`;
  - `vector_coverage`: each in-scope test vector and the test that covers it, or `missing`;
  - `out_of_scope` and `harness_changes`: anything built or changed that the story didn't ask for.

  A blocking finding cites a rule or shows a concrete failure (a failing scratch test, a command's output). Style is never blocking: Prettier and Oxlint own it. A harness change the story didn't allow is a blocking finding (rule HR-9.7), fixed by reverting it. The reviewer never asks for work outside the story; it may suggest a follow-up. `approve` may carry nits, and nits alone never start another round. The orchestrator posts the verdict as a PR review. It is advice: the ruleset requires no approvals, and the owner merges (ST-23).
- **HR-19 Sessions.** CI fixes and review fixes resume the implementer's session (`claude -p --resume <session_id>`), so it keeps what it learned about the code; the orchestrator keeps the session ID in the run record (HR-2). The reviewer always starts a new session (HR-17).

## Open questions

These are the remaining harness design topics, taken in order.

- ~~**OQ-1**~~ Resolved → HR-9 to HR-11 (definition of ready, spec gaps first, ready check), D-46.
- ~~**OQ-2**~~ Resolved → HR-12 to HR-19 (roles, models, credentials, permissions, handoff, review), D-47.
- **OQ-3** **Hooks.** Deterministic guards around agents: `pnpm check` before push (HR-3.5); keeping the implementer out of `specs/` and out of harness files its story doesn't allow (HR-15.2, HR-15.3); lockfile changes beyond HR-9.6; the owner's sign-off for changes to harness files and decisions.
- **OQ-4** **Skills.** Reusable procedures, e.g. implementing a story against its test vectors, proposing a spec change through a PR.
- **OQ-5** **`AGENTS.md` v1** and the implementer's and reviewer's role instructions (HR-3.3, HR-17), written once OQ-1 to OQ-4 are settled, before the first Phase 0 story. `AGENTS.md` v0 still tells agents to open PRs, which HR-14 forbids. The glossary gains the harness's terms in the same change.
- **OQ-6** **The orchestrator.** How it reads Shortcut, runs agents headless in worktrees, enforces HR-6, and escalates (HR-4). Includes configuring Shortcut's GitHub integration so it moves a story only to Done, on merge; the orchestrator makes every other move (HR-3.2, HR-3.8, HR-4).
- **OQ-7** **Run records.** What each run records (outcome, retries, rounds, cost, reviewer findings, the model, and the implementer's session ID for HR-19) so the harness can be improved from evidence.
