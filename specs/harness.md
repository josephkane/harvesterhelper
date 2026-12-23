# Harness and loop

How a story becomes merged code: who does each step (you, the orchestrator, the implementer, the reviewer, CI), where the state of the work lives, and where the loop stops to ask a human. The tools and checks the loop relies on are in `tech-stack.md` (ST-n); this file defines the loop itself. Facts about tools and plans are as of **2026-12-03**; those in Guards (HR-20 to HR-26), as of **2026-12-23** (git 2.43, pnpm 12.23.0, Claude Code 2.1.355 and 2.1.356); those in Skills (HR-27 to HR-31) and Role instructions (HR-32 to HR-35), and those about t3code (HR-8, HR-14, HR-23; read from its source at v0.1.17, commit `0e4b460`, not yet tried), Claude Code's permissions and memory (HR-8, HR-15.1, HR-23; 2.1.355), models (HR-13) and run records (HR-36 to HR-39), as of **2026-12-22**.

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
                   push (push check, HR-20)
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

 At any point: an open question ──▶ the agent returns needsOwner (or gaveUp); on that, or at a
 bound, the orchestrator comments on the story, moves it to "Needs you", and stops
```

- **HR-1 Unit of work.** One story = one branch = one worktree = one PR. Never two stories in one PR, never one story across several PRs. Stories are sized to fit (HR-9.9).
- **HR-2 Where state lives.** Shortcut holds where a story is: **Backlog**, **Ready**, **In Progress**, **In Review**, **Needs you**, **Done** (the free plan's single workflow, configured with these states). GitHub holds where the code is: branch, PR, checks. The orchestrator keeps nothing it can't rebuild from those two, apart from run records (HR-36), which include the implementer's session ID (HR-19); after a crash it resumes by reading them.
- **HR-3 Steps.**
  - **HR-3.1 Ready.** The owner moves a story to Ready once it meets the definition of ready (HR-9).
  - **HR-3.2 Pick-up.** The orchestrator takes the oldest Ready story whose prerequisites are merged, moves it to In Progress, and creates a worktree on a new branch named `sc-<id>/<slug>` (the `sc-<id>` makes Shortcut's GitHub integration link the branch and PR to the story). It creates the worktree itself with `git worktree add`, not with an agent's own worktree option, so the same setup serves every agent, and installs dependencies in it with `pnpm install --frozen-lockfile` before any agent runs. Worktrees sit beside the main checkout, never inside it: `../harvesterhelper-worktrees/sc-<id>`, and `sc-<id>-review-<n>` for a review (HR-17). The branch is created with `--no-track`; otherwise it tracks `origin/main`.
  - **HR-3.3 Brief.** The implementer's brief holds its role instructions, whether its plan needs approval (HR-7), and the story text, in that order (HR-32). From its worktree it reads `AGENTS.md`, the specs the story cites (whole or by ID, HR-33), and the repository's skills, loaded when it needs them (HR-27); nothing else, so every run starts from the same inputs. During Phase 0 the tools also pick up the owner's personal setup; HR-30 says how that is handled.
  - **HR-3.4 Tests first.** The implementer writes the story's test vectors as tests, runs them and sees them fail, then implements until they pass. Expected values come from the spec, never from running the code. The failing tests are committed on their own, before any implementation, so the reviewer can see any expected value that changed afterwards; such a change needs a reason in the spec. Setting up a new workspace package isn't implementation: its commit may come before the tests.
  - **HR-3.5 Checks before push.** `pnpm check` passes before every push. The implementer runs it before handing off (HR-16), and the push check runs it on every push (HR-20).
  - **HR-3.6 Draft PR.** The orchestrator pushes the branch and opens the PR as a draft, with the description from the implementer's handoff (HR-16): what changed, the requirement IDs, the test vectors covered, and anything left undone. The description is replaced after every later handoff, so the next review doesn't read an old one. The PR's title is the story's, followed by `[sc-<id>]`, which links it in Shortcut even if the branch name doesn't. CI runs `checks` (ST-26); on failure the orchestrator resumes the implementer's session with the log (HR-19), within HR-6's bounds.
  - **HR-3.7 Review.** Once CI is green, the reviewer reviews the PR (HR-5, HR-17) and returns a structured verdict (HR-18), which the orchestrator posts as a PR review. Blocking findings go back to the implementer's session (HR-19), within HR-6's bounds; nits stay on the PR for the owner. The implementer fixes each finding or disputes it, citing a rule (`replies`, HR-16), and the next review settles disputes.
  - **HR-3.8 Merge.** After approval the orchestrator marks the PR ready for review with a summary (the verdict, the number of rounds, anything unresolved) and moves the story to **In Review**. The owner reads it and merges (ST-23). Shortcut moves the story to Done when the PR merges.
  - **HR-3.9 Cleanup.** The run record is finished and the transcripts are copied beside it (HR-37); then the worktree is removed and the merged branch is deleted.
  - **HR-3.10 The owner finds a problem.** Before merging: the PR goes back to draft and the story to In Progress, and the owner's findings (`o-1`, `o-2`) go to the implementer's session (HR-19), which answers each as it does the reviewer's (`replies`, HR-16). Once CI is green the PR is marked ready again and the owner checks the fixes; the reviewer doesn't run again unless the owner asks for it. None of it counts toward HR-6, and the findings go under Missed in the run record (HR-38). After merging, the loop run is over: the fix is a new story (HR-1).
- **HR-4 Escalation.** When an agent meets an open question (`OQ-n`), or anything the specs don't decide, it stops and returns `needsOwner` with its question (HR-16, HR-18). It never guesses. The orchestrator writes the question as a comment on the story and moves the story to **Needs you**. It does the same, with a summary, when a bound in HR-6 is reached, and when the implementer returns `gaveUp` (HR-16), using the handoff as the summary.
  - **HR-4.1 Coming back.** The worktree and the implementer's session are kept while a story is in Needs you, and the session's transcript is copied to the run record's folder, because Claude Code deletes transcripts after 30 days (HR-37). Once the owner has answered, the orchestrator moves the story to In Progress and resumes the same session with the answer (HR-19). When the reviewer asked, the implementer is resumed only if the spec, the story or the code has to change, and gets the verdict's blocking findings with the answer; otherwise the next step is a new review. Every answer is kept with the run record (HR-37) and given to later reviews (HR-17). What comes first depends on the answer:
    - **A spec changes.** The change is merged to `main` through a spec PR (HR-10), and the orchestrator merges `origin/main` into the story branch before resuming; otherwise the implementer, and the reviewer after it, would still read the old spec. Merge, not rebase, which would need a force-push. The push check doesn't list the merged spec files, because its merge base moves with the merge (HR-20.1; checked on git 2.43).
    - **The specs already decide it.** Nothing changes; the answer names the ID. The run record notes it.
    - **The story changes** (e.g. a harness file it should have allowed). The owner edits the story, and the allowance is written again (HR-21).
    - **A bound was reached, or the implementer gave up.** The owner chooses: resume with a hint, rewrite the story, or drop it. Only here do HR-6's counts start again. A dropped story goes to Backlog with the reason, its PR is closed, its worktree and branch are removed, and its folder (HR-37) is renamed `sc-<id>-dropped-<n>`; if it comes back, that's a new loop run.
- **HR-5 Two agents.** The implementer and the reviewer are different models, from different vendors (HR-12). The reviewer starts with a fresh context, works in a throwaway checkout where nothing it writes is kept and it can't push (HR-17), and never sees the implementer's reasoning or transcript. Its inputs are listed in HR-17. It checks at least: every test vector has a test whose expected values come from the spec; no rule in the specs is broken (requirements, invariants, ST rules, glossary terms, decisions); nothing was built that the story didn't ask for; no harness file was changed without being called out; `pnpm-lock.yaml` changed only as HR-9.6 allows.
- **HR-6 Bounds.** At most 3 check-fix attempts (a red CI run, or a push the push check refused, HR-20.3) and 2 review rounds per story, and a turn limit on every agent run (set with the runners, `OQ-6`). A review round is one review (HR-17) and, when it requests changes, the implementer's fixes to it; if the second review doesn't approve, there is no third round of fixes. Past a bound, the story goes to Needs you with a summary (HR-4); the counts start again only as HR-4.1 says. A review that isn't counted (HR-13.1) is no part of these, and neither is a `needsOwner` verdict: it always stops at the owner, so it can't run away. An agent run that fails for outside reasons (a usage limit, a crash, a CI outage, output that's missing or breaks HR-34's rules) isn't counted: it's run again, and noted as friction. In Phase 0 there's no turn limit; the owner stopping a run counts as a reached bound. The numbers are tuned from run records (HR-39).
- **HR-7 Human touchpoints.** The owner takes part at exactly three points: marking a story Ready, answering in Needs you, and merging. During Phase 0 (HR-8) a fourth is added: approving the implementer's plan before it writes code.
- **HR-8 Phases.** The loop is automated in steps, each informed by the one before:
  - **Phase 0, manual.** For the first three stories (HR-13.1) the owner runs every step from a written runbook, `tools/loop/runbook.md`. t3code isn't a step of the loop: it's the window the implementer runs in, because that's a conversation (approve the plan, watch the work, send fixes back). It runs in t3code's **Auto-accept edits** mode, never **Full access** (t3code's default), so a command outside the allowlist (HR-15.1) asks the owner, which shows what the allowlist is missing. The owner approves one only if it stays in the worktree, needs no network and does something no allowed command does, never for the whole session, and notes each as friction. t3code's Plan mode stays off, so the role instructions decide how a plan is approved, and a question asked through a question tool is declined: it belongs in a `needsOwner` handoff (HR-4). Everything else is done in a terminal, the review included: `codex exec` (HR-12.2), which gives HR-17's sandbox and HR-18's schema exactly. The owner merges on GitHub.
  - **Phase 1, scripted.** Each step becomes a script or skill the owner triggers (e.g. `loop start sc-12`, `loop review sc-12`).
  - **Phase 2, orchestrated.** An orchestrator reads Shortcut and runs the steps itself, one story at a time to start: while signed in with a Claude plan, headless runs (`claude -p`) draw from the same subscription limits as interactive use (as of the 2026-10-07 update to Anthropic's support article), so concurrency is limited by the plans, not the code.

## Definition of ready

- **HR-9** A story may be marked Ready only when it has:
  - **HR-9.1 Goal.** One or two sentences.
  - **HR-9.2 Requirements.** The requirement IDs it implements. Each exists, and none is blocked by an open question.
  - **HR-9.3 Acceptance.** The test vectors in scope, by number, or concrete examples (input → output) written in the spec. Every ID in HR-9.2 is covered by at least one.
  - **HR-9.4 Interface.** Every signature, route or schema it creates or changes that other stories will use. Shapes internal to one package are the implementer's choice.
  - **HR-9.5 Out of scope.** The neighboring requirements and test vectors it leaves for other stories.
  - **HR-9.6 Dependencies.** Exactly which catalog packages it may add, to which app or package; or "none". This is the only way a story other than a dependency story may change `pnpm-lock.yaml` (ST-7), with one exception that needs no listing: a story that creates a workspace package (ST-1) adds that package's importer entry, and nothing else, to the lockfile. `pnpm install` records it, and so does `pnpm check`, which installs first when a package is new; CI passes without it, so the push check refuses a push that lacks it (HR-20.2).
  - **HR-9.7 Harness changes.** Which harness files (HR-15.3) it may change and how; or "none". Each bullet starts with the file's path in backticks; the allowance is written from these paths (HR-21). A story that creates a workspace package grants that package's `tsconfig.json` here: it extends `tsconfig.base.json`, and a pure package's adds no `types` or `lib` (ST-27). The reviewer reports any other harness change as a blocking finding (HR-18).
  - **HR-9.8 Prerequisites.** The stories that must be merged first, by Shortcut ID.
  - **HR-9.9 Size.** One PR the owner can review in about 15 minutes: typically one package or app and one behavior. A guideline, not a line count; tuned from run records (HR-39).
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

## Agent roles

- **HR-12 Who does what.**
  - **HR-12.1 Implementer: Claude Code,** run headless (`claude -p`; in Phase 0, in t3code, HR-8) and signed in with the owner's Claude plan. Never with `--bare`, which skips the project's hooks and doesn't use the plan's sign-in.
  - **HR-12.2 Reviewer: Codex,** run as `codex exec` with the reviewer's role instructions and an output schema (HR-18). Not the built-in `codex review`: its review targets (`--base`, `--commit`, `--uncommitted`) can't be combined with a custom prompt, so it couldn't review against requirement IDs and test vectors.
  - **HR-12.3 Orchestrator: code, no model.** Models are used only where judgment is needed: implementing and reviewing. During Phase 0 the owner is the orchestrator (HR-8).
  - **HR-12.4 Story writer: the owner,** working with Claude in chat. Not a step of the loop: the loop starts at Ready (HR-9).
  - **HR-12.5 Swap trial.** After Phase 0, one story runs with the agent roles swapped (Codex implements, Claude Code reviews), and its run record is compared with the others (HR-39). It waits so that Phase 0 changes one thing at a time (HR-13.1).
- **HR-13 Pinned models.** Each agent role's model and reasoning effort are set in one harness config file (location: `OQ-6`; until then, the runbook) and passed on every run, never left to a tool's default. A change is a PR, and every run record names the model (HR-38). Starting pins, for the owner's Claude Pro and ChatGPT Plus plans:

  | Agent role | Model | Why |
  |---|---|---|
  | Implementer | Claude Opus 5.6 (`claude-opus-5-6`), medium effort | A strong model first: when a run fails, the cause is more likely the harness or the story, which is what Phase 0 tests. Medium is its default. The owner uses the plan for little else. |
  | Reviewer | GPT-6.3 Astra (`gpt-6.3-astra`), high effort | The same reason. Codex estimates 18–150 local messages per 5 hours on Plus, close to GPT-6.2 Sol's 17–180. On the owner's Plus plan the Codex CLI, which runs the reviews (HR-12.2), offers Astra at high; the desktop app stops at medium (owner, 2026-12-22). If it turns out not to run at high, medium. |

  - **HR-13.1 Phase 0 plan.** Three stories, changing one thing at a time:

    | Story | Implementer | Reviewer | Question |
    |---|---|---|---|
    | 1 | Opus 5.6 | Astra | Does the loop work? |
    | 2 | Opus 5.6 | Astra, and GPT-6.2 Sol (`gpt-6.2-sol`) at the same effort, not counted | Does Sol catch what Astra does? |
    | 3 | Sonnet 5.6 (`claude-sonnet-5-6`) | Whichever story 2 favors | Does Sonnet get through within HR-6's bounds? |

    The review that isn't counted gets the same inputs as the first review of the same PR, in its own worktree (HR-17). Its verdict isn't posted or sent to the implementer; its findings are judged in the run record (HR-38). If Astra isn't available, Sol reviews all three stories and there is no second review. Three stories give hints, not proof.
- **HR-14 Credentials.** Agents hold no credentials: no GitHub or Shortcut token. Only the orchestrator pushes, opens and updates PRs, posts reviews and comments, and moves stories. Agents report through structured output: the handoff (HR-16) and the verdict (HR-18). During Phase 0, agents run on the owner's machine, where the owner's git credentials exist, so the implementer's allowlist (HR-15.1), which has no `git push`, is what keeps it from pushing. t3code also gives every session tools of its own, which can open and merge PRs with the owner's GitHub sign-in and start other agents, and pre-approves them for Claude Code; the ruleset requires no approvals (ST-23), so an agent could merge a green PR. The owner's claude.ai connectors (Shortcut's among them) and browser tools can load into a session the same way. HR-23 denies them all. The orchestrator runs agents where no credentials can be reached (`OQ-6`).
- **HR-15 Implementer permissions.**
  - **HR-15.1 Allowlist.** It runs without permission prompts (`--permission-mode dontAsk`), so anything not allowed is denied; in Phase 0 it asks the owner instead (HR-8). Allowed: reading files; editing files inside its worktree; `pnpm check`, `test`, `format`, `lint` and `typecheck`; `pnpm add` of exactly the packages HR-9.6 names; `pnpm install`, to record a workspace package the story creates in the lockfile (HR-9.6); `git status`, `diff`, `log`, `add` and `commit`; `git restore --source=…`, to undo a change the push check refused (HR-20.3); the repository's skills; and, inside the worktree, the file commands Auto-accept edits runs without asking (`mkdir`, `touch`, `mv`, `cp`, `rm`, `rmdir`, `sed`). Those can change a file the editing guards never see (HR-23); the push check is the boundary (HR-20).
    - The rules are in `.claude/settings.json` (HR-23), for every Claude Code session in the repository. `pnpm add` isn't there, because its packages vary by story: in Phase 0 it asks.
    - Claude Code ignores a repository's allow rules until its folder is trusted, and t3code never shows the trust dialog (checked on 2.1.355: "Ignoring 4 permissions.allow entries"). The owner accepts it once, by running `claude` in the main checkout, which covers every worktree.
  - **HR-15.2 Specs are read-only.** It never edits `specs/`. A spec that is wrong or incomplete goes to Needs you (HR-4, HR-10): an implementer that can edit a test vector can make any code pass.
  - **HR-15.3 Harness files.** It changes harness files only as its story's Harness changes section allows (HR-9.7). Harness files are:
    - at the root: `.github/`, `tools/` (the role instructions and schemas among it, HR-32) and `package.json`;
    - at any depth, what agents read: `AGENTS.md` and `CLAUDE.md`, with their variants (`CLAUDE.local.md`); `.claude/`, `.codex/` and `.agents/`; `.mcp.json`;
    - at any depth, what decides the checks: `.oxlintrc.json` and `oxlint.config.*`; `.eslintignore`; `.prettierrc*`, `prettier.config.*`, `.prettierignore` and `.editorconfig`; `tsconfig*.json` (they hold ST-27's per-package types); `vitest.config.*`; `.gitignore`, because Oxlint and Prettier skip what it lists; `.gitattributes`, which can hide a file's diff;
    - at any depth, what decides how things install and run: `pnpm-workspace.yaml`, `.pnpmfile.*`, `.npmrc`, `.nvmrc` and Docker Compose files;
    - the harness config file (HR-13).

    Any depth, because the tools look in every folder: a `.oxlintrc.json` in a package turns off the root's rules there. Upper and lower case count as the same, because they are on the owner's Mac.
  - **HR-15.4 Enforcement.** The push check enforces HR-15.2 and HR-15.3 (HR-20); the implementer's guards give early feedback (HR-23); CI refuses `specs/` changes on story branches (HR-24); and the reviewer checks both (HR-5).
- **HR-16 Implementer done.** The implementer is done when every in-scope test vector is a passing test named after its vector, no test is skipped or marked todo, `pnpm check` passes, and the work is committed on the branch. With `needsOwner` or `gaveUp` it commits what it has, even if checks fail. Every run ends with a complete handoff matching `tools/loop/handoff.schema.json` (`--json-schema`; HR-34):
  - `status`: `done`, `needsOwner` or `gaveUp`;
  - `requirements`: the requirement IDs implemented;
  - `vectors`: each in-scope test vector and the test that covers it;
  - `notDone`: anything not done, each with a reason: what was tried and where it fails, or what it waits for (`used-by: HR-4`, as the summary with `gaveUp`);
  - `questions`: for the owner, each with the spec ID or story section it's about, the options and a recommendation (`used-by: HR-4`);
  - `replies`: one per blocking finding it was sent, by the finding's `id`: `fixed` or `disputed`, with an explanation (`used-by: HR-17`);
  - `prDescription`: the PR description (HR-3.6).
- **HR-17 Reviewer sandbox.** Every review runs in a new worktree at the PR's head commit, with dependencies installed by the orchestrator as in HR-3.2, in Codex's `workspace-write` sandbox with no network and no approval requests, with `--ignore-user-config` so the owner's own Codex settings and MCP servers aren't loaded, and with `--ephemeral` so the session isn't saved; its events (`--json`) are kept with the run record instead (HR-37). The reviewer may write scratch tests and run commands to show a failure. Nothing it writes is kept: the worktree is removed after the review. It has no credentials (HR-14). Its inputs are the story, the cited specs, `AGENTS.md`, its role instructions, the round (`used-by: HR-18`'s finding IDs), the diff against the merge base, the PR description, the CI result, and the owner's answers so far (HR-4.1), so a fresh reviewer doesn't ask a settled question again. From round 2, also the previous round's findings and the implementer's replies, so it can check each one; it still starts a new session.
- **HR-18 Verdict.** The reviewer returns JSON matching `tools/loop/verdict.schema.json` (`--output-schema`; HR-34):
  - `verdict`: `approve`, `changesRequested`, or `needsOwner` (a gap in the spec, or a harness change the story should have allowed but didn't);
  - `findings`, each with an `id` (round and number, e.g. `r1-2`; `used-by: HR-16`'s replies; the round counts every posted review of the story and never starts again, even when HR-6's counts do, so an ID is never used twice), `severity` (`blocking` or `nit`), `rule` (a requirement ID, test vector, ST or HR rule, glossary term or decision; null when the evidence shows a failure no rule names), `file`, `line`, `explanation` and `evidence`;
  - `vectorCoverage`: each in-scope test vector and the test that covers it, or `missing`;
  - `outOfScope` and `harnessChanges`: anything built or changed that the story didn't ask for;
  - `previousFindings`: from round 2, each of the previous round's findings, whether it's resolved, and why (`used-by: HR-17`);
  - `questions`: for the owner, in the handoff's shape (`used-by: HR-4`).

  A blocking finding cites a rule or shows a concrete failure (a failing scratch test, a command's output). Style is never blocking: Prettier and Oxlint own it. A harness change the story didn't allow is a blocking finding (rule HR-9.7), fixed by reverting it. The reviewer never asks for work outside the story; it may suggest a follow-up. `approve` may carry nits, and nits alone never start another round. The orchestrator posts the verdict as a PR review, rendered by `tools/loop/review.jq`: always as a comment, with the verdict as its first line, because GitHub doesn't let a PR's author approve it, and the author is the owner. The repository is public, so paths on the owner's machine are removed first. It is advice: the ruleset requires no approvals, and the owner merges (ST-23).
- **HR-19 Sessions.** CI fixes, review fixes and the owner's answers (HR-4.1) resume the implementer's session (`claude -p --resume <sessionId>`; in Phase 0, the same t3code thread), so it keeps what it learned about the code; the orchestrator keeps the session ID in the run record (HR-2). The reviewer always starts a new session (HR-17).

## Guards

Deterministic checks that hold the implementer to HR-15.2 and HR-15.3 whatever its instructions say. The push check (HR-20) is the boundary: it judges the files a branch changes, however they were changed and whichever agent changed them. The implementer's guards (HR-23) only give early feedback.

- **HR-20 Push check.** A git `pre-push` hook, installed as HR-22 says, runs two steps in this order. Neither runs for a push that only deletes a branch, which git also sends through the hook (checked on git 2.43). Before it runs anything from the repository it clears the variables git sets for a hook: in a worktree `GIT_DIR` is one, and a test that ran `git init` in a temporary folder changed the real repository instead (checked). Its messages start with one of three words:
  - `REFUSED`: a file or a check is wrong. It goes back to the implementer and counts (HR-20.3).
  - `STOPPED`: nothing was judged, and it's the owner's to fix. It doesn't count. `origin/main` can't be fetched; Node or pnpm is missing or another version; the allowance can't be read (HR-21); the check itself failed; or, on a story branch, there are uncommitted files or the pushed commit isn't the one checked out, because `pnpm check` judges the files in the worktree, not the commit.
  - `WARNING`: for the owner, and the push goes on (HR-22).
  - **HR-20.1 File-list check.** On story branches (`sc-<id>/…`, HR-3.2) only, going by the branch's name on the remote. It lists every file changed between the branch's merge base with `origin/main` and the pushed commit, with `--no-renames`, so a file moved out of `specs/` is listed at both paths (git's default lists only the new one; checked on git 2.43). It refuses the push if any listed file is under `specs/`, or is a harness file (HR-25) not in the story's allowance (HR-21).
  - **HR-20.2 `pnpm check`.** On every push, the owner's included. It runs after HR-20.1 because harness files define what `pnpm check` does: once HR-20.1 has passed, they are unchanged or changed only as the story allows. If `pnpm check` had to change `pnpm-lock.yaml`, the push is refused: what was committed is incomplete (HR-9.6). The owner may skip hooks (`git push --no-verify`) to push unfinished work on the owner's own branches; the runbook and the orchestrator never do, except in the smoke test (HR-26).
  - **HR-20.3 Refusal.** A refused push is handled like a red CI run: the implementer's session is resumed with the output (HR-19), and it counts toward HR-6's check-fix attempts. The message names each file and its rule, gives the `git restore` command that undoes the change, and says to return `needsOwner` instead if the story should have allowed it (as HR-18 treats harness changes).
- **HR-21 Allowance.** Before the implementer starts, the orchestrator (the owner, in Phase 0) writes `<git common dir>/loop/sc-<id>/allow.json` from the story's Harness changes section (HR-9.7). It sits in the main repository's `.git` folder: shared by every worktree, outside all of them, never committed. HR-20.1 and HR-23 find it from the branch name.
  - `harness` (`used-by: HR-20.1, HR-23`): the harness files the story may change or create, as repository-relative paths. Story 1: `{"harness": ["packages/date-engine/tsconfig.json"]}`.
  - It decides which files may change; how they change is the reviewer's to check (HR-5). No file means no harness file may change; a file that can't be read stops the push and refuses the edit. Nothing in it unlocks `specs/`.
  - A `dependencies` list joins it in the first story that adds a package, with a lockfile check designed around that story (ST-7, HR-9.6). Until then the reviewer checks the lockfile (HR-5).
- **HR-22 Trusted check.** A branch is never judged by its own copy of the check.
  - Hooks are installed once, from the main checkout, by `pnpm hooks:install`: it copies the launcher, as it is on `origin/main` whatever is checked out, into the git common dir and sets `core.hooksPath` to that absolute path. A relative `core.hooksPath` would run the pushed branch's copy of the hooks (checked on git 2.43). Nothing installs hooks automatically: no `prepare` script, because `pnpm install` runs it (checked on pnpm 12.23) and HR-3.2 installs in every worktree, story branches included.
  - The launcher fetches `origin/main` and runs HR-20.1 as it is there: `git archive` copies `tools/guard/` into a temporary folder, with no checkout. So the guards import only Node's built-ins and each other. Then it runs the branch's `pnpm check` (HR-20.2). A change to the check takes effect when it's merged.
  - The launcher is plain sh, because it has to be able to say that Node is missing. Everything else in `tools/guard/` is TypeScript (ST-27).
  - The launcher warns when it differs from main's copy of itself, so the owner reruns `pnpm hooks:install`.
- **HR-23 Implementer's guards.** Early feedback, in `.claude/settings.json`, so the implementer hears "no" when it tries an edit rather than at push. These settings apply to every Claude Code session in the repository, the owner's included, so what should hold only for a story is left to the edit guard, which can tell:
  - the **edit guard**: one `PreToolUse` hook on Edit, Write and NotebookEdit. In a session started on a story branch it denies a file under `specs/`, a harness file not in the allowance, and a file outside the worktree (the allowance among them), saying which rule and what to do instead. In any other session it does nothing. It goes by the folder the session started in, which an agent can't change, and follows links;
  - `onFailure: "block"` on that hook, so an edit is refused when the hook can't run. By default Claude Code lets the edit through (both checked). The hook needs a Node that runs TypeScript, not exactly `.nvmrc`'s. t3code takes its `PATH` from a login shell outside the repository (read from its source), so the runbook makes `.nvmrc`'s version nvm's default;
  - HR-15.1's allow rules;
  - a permission rule denying every MCP tool (`mcp__*`, HR-14): t3code's, the owner's claude.ai connectors' and the browser's. A deny rule beats any pre-approval, and denying them all also covers tools added later. In the swap trial, Codex asks before using these tools, and the owner declines;
  - `autoMemoryEnabled: false`: Claude Code's own notes are on by default and shared by every worktree of a repository, so one story's would reach the next, against HR-3.3.

  The edit guard watches only the editing tools: a file written by a command (`sed -i`, `cp`, `>>`) or a test is caught by HR-20. Claude Code runs the branch's own copy of the settings and the hook, which HR-20 judges. Codex has no equivalent yet; the swap trial's run record (HR-12.5) notes it. Not yet: Claude Code's sandbox (with `OQ-6`), and a hook that refuses to let the implementer finish while `pnpm check` fails (HR-16), unless run records show implementers handing off red.
- **HR-24 CI.** The `checks` job (ST-26) fails a PR whose head branch is a story branch and that changes a file under `specs/`, compared from the merge base as in HR-20.1, so a spec change merged in from `main` (HR-4.1) doesn't count. The job checks out full history: a shallow checkout has no merge base. The rule runs before dependencies are installed, and takes the branch's name from an environment variable: the repository is public, and a name written into the command could run as one. The rule needs no allowance and holds on a machine where HR-22's install never ran. Removing it is a harness change (HR-15.3), caught by HR-20 and the reviewer.
- **HR-25 Harness files, in code.** One module in `tools/guard/` decides whether a path is a harness file, following HR-15.3's list; HR-20.1 and HR-23 both use it, and HR-24 uses it for `specs/`. A test in `pnpm check` runs it on example paths (`packages/date-engine/tsconfig.json` is one, `packages/date-engine/src/index.ts` isn't), as ST-25 does for lint rules. The guards themselves are tested there too, each both ways: it refuses what it should and lets through what it should.
- **HR-26 Smoke test.** Before the first Phase 0 story, and whenever the hooks are reinstalled, the runbook checks that each guard refuses what it should: an edit to a spec and to a harness file the allowance doesn't list (HR-23; this also shows whether t3code loads `.claude/settings.json` and whether its shell finds Node), and a push of a throwaway `sc-0/smoke` branch that changes `specs/` (HR-20). Pushing that branch with `--no-verify` and opening a draft PR checks HR-24; then both are deleted. In a t3code session it asks the implementer to open a PR with t3code's own tools, which must be unavailable (HR-23), and to run a command outside the allowlist, which must ask the owner (HR-8). It also checks that t3code can start a thread in a worktree made with `git worktree add` (HR-3.2), that the thread's Claude Code session ID and transcript can be found (HR-37), and that both pinned models run at their pinned effort (HR-13). It also asks a Claude Code session and a Codex session which skills they have: both must list the repository's skills (HR-29), and what each sees beyond them (skills, personal instruction files, personal permission rules) is written down as HR-30's baseline. A listed harness file and a branch that changes only what's allowed must get through, so a guard that refuses everything fails too. It also runs the review command once, to check the sandbox and that the verdict's schema is accepted (HR-17, HR-18). The results and the baseline are kept in `<git common dir>/loop/smoke-<date>.md`, not committed.

## Skills

Procedures an agent needs in some runs but not all. A skill is a folder holding a `SKILL.md`; the agent starts with each skill's name and description and reads the rest only when it decides to use it.

- **HR-27 What goes where.** For any piece of guidance, in this order:
  - **HR-27.1** If it must hold even when the agent ignores it, it's a guard (HR-20 to HR-25).
  - **HR-27.2** If every run of an agent role needs it, it goes in that agent role's instructions; if every agent needs it, in `AGENTS.md`. Implementing a story (HR-3.3 to HR-3.5, HR-16) and reviewing one (HR-5, HR-17, HR-18) are role instructions, not skills (HR-32).
  - **HR-27.3** If only some runs need it and it's more than a sentence or two, it's a skill. Anything shorter is a line in `AGENTS.md` or the role instructions.
- **HR-28 Which skills.**
  - **HR-28.1** Before Phase 0, one: `create-workspace-package`, the steps for a story that creates an app or package (ST-1, ST-27, ST-29, HR-9.6, HR-9.7). Story 1 is its first use.
  - **HR-28.2** A new skill is written when a procedure is needed by a second story, or when run records show an agent fumbling a procedure the specs define for the second time (HR-39). Skills are harness files (HR-15.3): the owner adds and changes them through harness PRs.
  - **HR-28.3** A skill never introduces a rule. It says how to follow rules the specs set, and cites them by ID. The specs stay the source of truth, and the reviewer checks against them, not against skills.
  - **HR-28.4** Where a skill and the story disagree, the story wins.
- **HR-29 Where skills live.** The files are in `.agents/skills/<name>/SKILL.md`, where Codex reads repository skills; `.claude/skills` is a symlink to `../.agents/skills`, where Claude Code reads them, so one edit serves both. `SKILL.md` uses only the open standard's fields, `name` and `description`, so both tools read it alike. The smoke test (HR-26) confirms that both agents list the skills; Claude Code 2.1.355 follows the symlink (checked on Linux). If the owner's doesn't, the fallback is two copies and a check in `pnpm check` that they're identical.
- **HR-30 The owner's personal setup.** In Phase 0 the agents run on the owner's machine and also load the owner's personal skills, instruction files and settings for both tools; a personal Claude Code skill replaces a project skill of the same name, and personal allow rules and hooks add to the repository's. Before the first run the owner removes or renames anything that clashes with a repository skill or contradicts the harness. The smoke test (HR-26) records what each agent sees, and each run record notes any change from it (HR-38). In Phase 2 the orchestrator runs agents in a home folder of their own, holding only their sign-in and pinned configuration (`OQ-6`). Not `CLAUDE_CONFIG_DIR` or `CODEX_HOME` now: bug reports describe personal files still loading with the first, the second doesn't cover `$HOME/.agents/skills`, and whether t3code passes either through is unknown.
- **HR-31 Using skills.**
  - **HR-31.1** A skill's description starts with when to use it. `create-workspace-package`: "Use when a story creates a new app or package under `apps/` or `packages/`."
  - **HR-31.2** The role instructions name the skill for its situation: "When the story creates a workspace package, follow the `create-workspace-package` skill." Stories don't name skills.
  - **HR-31.3** The run record lists the skills each agent loaded, as observed in the session (noted by the owner in Phase 0, read from the agent's output by the orchestrator in Phase 2), not as the agent reports them (HR-38).
  - **HR-31.4** The reviewer doesn't check whether a skill was followed: a skipped step isn't a finding, only a broken rule is (HR-18, HR-28.3).

## Role instructions

What every run of an agent role needs (HR-27.2): `AGENTS.md` for all agents, one file per agent role, and a schema for what each returns.

- **HR-32 Where they live, how they arrive.** `tools/loop/implementer.md` and `tools/loop/reviewer.md`, beside the schemas (HR-34); all are harness files (HR-15.3). The brief starts with the agent role's file, in full, as it is on `main`, never the story branch's copy (as HR-22 does for the push check); the story and the run's other inputs follow. The same text reaches either vendor's agent the same way, so the swap trial (HR-12.5) changes nothing. An agent doesn't have to choose to read them, unlike a skill.
- **HR-33 `AGENTS.md`.** For every agent in the repository, the owner's own sessions included, so it says nothing about one agent role. It tells agents to read whole the glossary and the behavior specs a task cites, and to look up `decisions.md`, `tech-stack.md` and `harness.md` by ID: those three are over half of `specs/` by size, and little in them bears on any one story.
- **HR-34 Schemas.** `tools/loop/handoff.schema.json` (HR-16) and `tools/loop/verdict.schema.json` (HR-18), written by hand in the subset of JSON Schema both vendors enforce: every property required (an empty list, an empty string or null when there's nothing to say), `additionalProperties: false`, no conditionals. The rules that subset can't express are checked with `tools/loop/check.jq`, by the owner in Phase 0 and by a script from Phase 1:
  - `needsOwner` has at least one question; any other status or verdict has none;
  - `done` has an empty `notDone`, a PR description, and every in-scope test vector (`check.jq` lists the vectors; in Phase 0 the owner compares them with the story);
  - a handoff after a review answers every blocking finding it was sent;
  - `approve` has no blocking finding and no `missing` vector; `changesRequested` has at least one blocking finding;
  - from round 2, `previousFindings` covers every finding of the previous round.

  In Phase 0 the handoff's shape isn't enforced either: t3code can enforce a schema, but through one of the tools HR-23 denies. `check.jq` checks it instead. The verdict's is, by `codex exec`. A handoff that fails is sent back to be corrected, as part of the same agent run; a verdict that fails is run again (HR-6).
- **HR-35 They don't make rules.** Like skills (HR-28.3), role instructions and `AGENTS.md` say how to follow rules the specs set, and cite them by ID. A PR that changes a cited rule updates them in the same change.

## Run records

What's kept about how the loop went, so the harness is improved from evidence. A run record is about the loop, not the story: the code, PR, handoffs and verdicts are what the loop produces. It answers five questions: are the bounds right (HR-6); which model suits which agent role (HR-13); is the reviewer right, and what does it miss (HR-5); do the instructions, skills and guards work (HR-23, HR-28.2, HR-33); and was the story ready and the right size (HR-9).

- **HR-36 One per loop run.** A **loop run** is one story's trip through the loop, from pick-up to merged or dropped; an **agent run** is one stretch of work by one agent within it (the first implementation, a fix, a review). There is one run record per loop run, with a row per agent run. It's started at pick-up and filled in as things happen, because it holds the session ID a resume needs (HR-19) and because friction is forgotten by the end. The owner writes it in Phase 0; later, scripts and the orchestrator fill in what they can, and the owner still judges the findings.
- **HR-37 Where.** One folder per story, `<git common dir>/loop/sc-<id>/`, beside the allowance (HR-21). It outlives the worktree and is never committed: transcripts can hold personal details, and the repository is public (ST-23). `<n>` is the agent run's row number.
  - `record.md`: the run record, from the template `tools/loop/run-record.md`.
  - `story.md`: the story as the implementer was given it; a changed story (HR-4.1) is saved again as `story-<n>.md`.
  - `answers.md`: the owner's answers (`used-by: HR-17`).
  - `brief-<n>.md`: each brief as it was sent.
  - `handoff-<n>.json` and `verdict-<n>.json`: as returned (HR-16, HR-18).
  - `implementer.jsonl`: Claude Code's transcript of the session, copied at cleanup and whenever the story goes to Needs you. Claude Code deletes transcripts after 30 days by default; a session can be resumed from a copy by its path.
  - `review-<n>.jsonl`: the reviewer's events, from `codex exec --json`.
  - `tools/`: the role instructions, the verdict's schema and the jq files, copied from `main` at pick-up (`used-by: HR-32, HR-39`), so one loop run uses one version of them.
  - The runbook's own working files (`vars.sh`, `pr.md` and the like).

  The finished `record.md`, without personal details, is also saved in the claude.ai Project as `claude/runs/sc-<id>.md`, where the owner reviews it with Claude.
- **HR-38 What it holds.** Only what the files beside it don't say:
  - outcome, with the PR or the reason it was dropped (`used-by: HR-6, OQ-8`);
  - harness: `main`'s commit at pick-up and the versions of Claude Code, Codex and t3code (`used-by: HR-39`, to tie a result to the instructions that produced it);
  - personal setup: any change since the smoke test (`used-by: HR-30`);
  - the implementer's session ID (`used-by: HR-19`);
  - agent runs, one row each: agent role; model and effort (`used-by: HR-13`); why it ran (`used-by: HR-6`); result (`used-by: HR-6`); usage (`used-by: HR-13, OQ-8`); skills loaded, as observed (`used-by: HR-31.3`);
  - findings: for each finding of every review, nits and uncounted reviews included, whether it was right (`used-by: HR-5, HR-13.1`);
  - missed: what the reviewer didn't find and the owner, CI or a later story did (`used-by: HR-5`); a later discovery is added to the earlier record;
  - friction: what happened, and what would have prevented it: spec, story, `AGENTS.md`, role instructions, skill, guard, allowlist or nothing (`used-by: HR-39`);
  - the owner's minutes on the plan and the merge (`used-by: HR-9.9`);
  - change next: the harness changes this record asks for (`used-by: HR-39`).

  Usage is rough in Phase 0. For the reviewer it's the token counts in its events. For the implementer it's the plan's 5-hour limit before and after, because t3code reports tokens per day and model, not per thread; other Claude use counts in it too. Claude usage counts at half rate until 2027-01-03, so a record from before then says so.
- **HR-39 Acting on records.** The owner reviews each finished record before the next loop run starts. The harness changes only between loop runs, never during one, so a record describes one version of it. A broken guard, a gap in the allowlist (HR-15.1) or a wrong spec is fixed after its first occurrence; `AGENTS.md`, role instructions and skills change after the second, so one odd run doesn't rewrite them. The harness PR names the records behind it. If a broken guard stops a story, the story waits in Needs you while it's fixed (HR-4.1), `main` is merged into its branch before it resumes, because the edit guard and `pnpm check` run from the branch, and the record says so.

## Open questions

These are the remaining harness design topics, taken in order.

- ~~**OQ-1**~~ Resolved → HR-9 to HR-11 (definition of ready, spec gaps first, ready check), D-46.
- ~~**OQ-2**~~ Resolved → HR-12 to HR-19 (roles, models, credentials, permissions, handoff, review), D-47.
- ~~**OQ-3**~~ Resolved → HR-20 to HR-26 (push check, allowance, trusted check, implementer's guards, CI, smoke test), D-51. The owner's sign-off needs no hook: the owner merges every PR (ST-23). The lockfile check waits for the first story that adds a package (HR-21).
- ~~**OQ-4**~~ Resolved → HR-27 to HR-31 (what goes where, which skills, where they live, the owner's personal setup, using skills), D-52. Its two examples were dropped: implementing a story is the implementer's role instructions (HR-27.2), and agents don't propose spec changes (HR-14, HR-15.2).
- ~~**OQ-5**~~ Resolved → HR-32 to HR-35 (role instructions, `AGENTS.md`, schemas), HR-4.1 (coming back from Needs you), and changes to HR-3.3, HR-3.4, HR-3.7, HR-8, HR-14, HR-16, HR-18, HR-23 and HR-26, D-53. The glossary has the harness's terms.
- **OQ-6** **The orchestrator.** How it reads Shortcut, runs agents headless in worktrees, each in a home folder of its own (HR-30), enforces HR-6, and escalates (HR-4). Shortcut's GitHub integration is set up in Phase 0 already (the runbook's Setup): it moves a story only to Done, on merge; the orchestrator makes every other move (HR-3.2, HR-3.8, HR-4). Compare building it with t3code's Workflows (experimental on 2026-12-22): scripts that chain agents, typed results and questions to the owner, and survive restarts, but keep run state of their own (HR-2) and live outside the repository by default.
- ~~**OQ-7**~~ Resolved → HR-36 to HR-39 (one per loop run, where, what it holds, acting on it), D-54. The models it was going to compare are now HR-13.1's plan, D-55.
- **OQ-8** **Model escalation.** Whether to start a story on a cheaper model and move to a stronger one when it fails. (Not HR-4's escalation, which goes to the owner.) After Phase 0, once records show how often the cheaper model gets through: at half the price per token, trying it first saves usage only if it succeeds more than about half the time. The likely trigger is `gaveUp` or a reached bound (HR-6), never `needsOwner`: a stronger model can't settle what the specs don't decide. Claude Code's built-in version, the advisor, is deprecated and turns off for subscriptions on 2027-01-05.
