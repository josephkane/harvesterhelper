# Harness and loop

How a story becomes merged code: who does each step (you, the orchestrator, the implementer, the reviewer, CI), where the state of the work lives, and where the loop stops to ask a human. The tools and checks the loop relies on are in `tech-stack.md` (ST-n); this file defines the loop itself. Facts about tools and plans are as of **2026-12-03**.

## The loop

```
 Shortcut          Orchestrator        Implementer            GitHub CI        Reviewer             Owner
 ────────          ────────────        ───────────            ─────────        ────────             ─────
 Ready ───────────▶ pick sc-12
 In Progress ◀────── move it
                     git worktree add
                     branch sc-12/<slug>
                     hand over the brief ──▶ read specs
                                            plan
                                            tests from vectors (red)
                                            implement (green)
                                            pnpm check (hook)
                                            commit, push,
                                            open draft PR ──▶ checks
                                                 ◀── red: fix (≤3 tries)
                                                         green ─────▶ fresh context,
                                                                      read-only:
                                                                      story + specs + diff
                                            ◀── findings ───────────── changes requested
                                            fix (≤2 rounds)
                                                                      approved ─────────▶ read summary,
 Done ◀───────────────────────────────── (Shortcut's GitHub integration) ◀──────────────── merge
                     remove worktree, record the run

 At any point: an open question or ambiguity ──▶ comment on the story, move it to "Needs you", stop
```

- **HR-1 Unit of work.** One story = one branch = one worktree = one PR. Never two stories in one PR, never one story across several PRs. Stories are sized to fit (HR-9.9).
- **HR-2 Where state lives.** Shortcut holds where a story is: **Backlog**, **Ready**, **In Progress**, **In Review**, **Needs you**, **Done** (the free plan's single workflow, configured with these states). GitHub holds where the code is: branch, PR, checks. The orchestrator keeps nothing it can't rebuild from those two, apart from run records (`OQ-7`); after a crash it resumes by reading them.
- **HR-3 Steps.**
  - **HR-3.1 Ready.** The owner moves a story to Ready once it meets the definition of ready (HR-9).
  - **HR-3.2 Pick-up.** The orchestrator takes the oldest Ready story whose prerequisites are merged, moves it to In Progress, and creates a worktree on a new branch named `sc-<id>/<slug>` (the `sc-<id>` makes Shortcut's GitHub integration link the branch and PR to the story). It creates the worktree itself with `git worktree add`, not with an agent's own worktree option, so the same setup serves every agent.
  - **HR-3.3 Brief.** The implementer receives the story text, the spec files it cites, and `AGENTS.md`; nothing else, so every run starts from the same inputs.
  - **HR-3.4 Tests first.** The implementer writes the story's test vectors as tests, runs them and sees them fail, then implements until they pass. Expected values come from the spec, never from running the code.
  - **HR-3.5 Checks before push.** `pnpm check` passes before every push; a hook enforces it (`OQ-3`).
  - **HR-3.6 Draft PR.** The implementer opens the PR as a draft. Its description lists what changed, the requirement IDs, the test vectors covered, and anything left undone. CI runs `checks` (ST-26); on failure the implementer gets the log and fixes it, within HR-6's bounds.
  - **HR-3.7 Review.** Once CI is green, the reviewer reviews the PR (HR-5) and returns a structured verdict: approve, or findings, each tied to a requirement ID or a concrete failure. Findings go back to the implementer, within HR-6's bounds.
  - **HR-3.8 Merge.** After approval the PR is marked ready for review with a summary: the verdict, the number of rounds, anything unresolved. The owner reads it and merges (ST-23). Shortcut moves the story to Done when the PR merges.
  - **HR-3.9 Cleanup.** The worktree is removed, the merged branch is deleted, and the run is recorded (`OQ-7`).
- **HR-4 Escalation.** When an agent meets an open question (`OQ-n`), anything the specs don't decide, or a bound in HR-6, it writes the question or a summary as a comment on the story, moves the story to **Needs you**, and stops. It never guesses.
- **HR-5 Two agents.** The implementer and the reviewer are different models (which does which: `OQ-2`). The reviewer starts with a fresh context, can read but not write or push, and never sees the implementer's reasoning or transcript. Its inputs are the story, the cited specs, the diff and the CI result. It checks at least: every test vector has a test whose expected values come from the spec; no rule in the specs is broken (requirements, invariants, ST rules, glossary terms, decisions); nothing was built that the story didn't ask for; no harness file was changed without being called out.
- **HR-6 Bounds.** At most 3 CI-fix attempts and 2 review rounds per story, and a turn limit on every agent run (set with the runners, `OQ-6`). Past a bound, the story goes to Needs you with a summary (HR-4). The numbers are tuned from run records (`OQ-7`).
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
  - **HR-9.6 Dependencies.** Exactly which catalog packages it may add, to which app or package; or "none". This is the only way a story other than a dependency story may change `pnpm-lock.yaml` (ST-7).
  - **HR-9.7 Harness changes.** Which harness files it may change (lint configuration, lint self-test, CI, `AGENTS.md`, hooks, skills) and how; or "none". The reviewer reports any other harness change as a finding (HR-5).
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

## Open questions

These are the remaining harness design topics, taken in order.

- ~~**OQ-1**~~ Resolved → HR-9 to HR-11 (definition of ready, spec gaps first, ready check), D-46.
- **OQ-2** **Roles.** Which model implements and which reviews (Claude, Codex, or one reviewing the other), what each may change, and what "done" means for each.
- **OQ-3** **Hooks.** Deterministic guards around agents: `pnpm check` before push (HR-3.5); the owner's sign-off for changes to harness files (lint configuration, lint self-test, CI, `AGENTS.md`, decisions).
- **OQ-4** **Skills.** Reusable procedures, e.g. implementing a story against its test vectors, proposing a spec change through a PR.
- **OQ-5** **`AGENTS.md` v1**, rewritten once OQ-1 to OQ-4 are settled.
- **OQ-6** **The orchestrator.** How it reads Shortcut, runs agents headless in worktrees, enforces HR-6, and escalates (HR-4).
- **OQ-7** **Run records.** What each run records (outcome, retries, rounds, cost, reviewer findings) so the harness can be improved from evidence.
