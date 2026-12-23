# Phase 0 runbook

How you take one story through the loop by hand (HR-8). You play two parts: the **owner**, who judges (HR-7), and the **orchestrator**, who moves things along (HR-12.3). The rules are in `specs/harness.md`; this file only says what to do, and cites them.

The worked example is story 1, "Date engine: step chain and Auto anchor", as `sc-12`. Replace the ID, slug and title in step 1; the other blocks read them from there.

- **Set up once:** [Setup](#setup), then the [Smoke test](#smoke-test).
- **Each story:** steps [1](#1-pick-up) to [10](#10-clean-up).
- **When something goes wrong:** the [side paths](#side-paths).

Checked on 2026-12-22 with Claude Code 2.1.355, Codex CLI 0.179.0 and t3code 0.1.17 (source at `0e4b460`). The guards were checked on 2026-12-23, on Linux, with Claude Code 2.1.355 and 2.1.356. The blocks are for zsh on macOS.

## How to use it

- Every terminal block starts from the story's variables. In a new terminal, load them first:

  ```sh
  source ~/harvesterhelper/.git/loop/sc-12/vars.sh
  ```

- **📝** marks the moment to fill in the run record, `$RUN/record.md` (HR-36). Don't leave it for the end.
- **`N`** is the row number of the agent run in the record's table. It names the files of that run: `brief-2.md`, `verdict-2.json` (HR-37). The example's rows are 1 implementer, 2 reviewer, 3 implementer (fixes), 4 reviewer. Yours differ as soon as there's a check fix or a question.
- Never use `git push --no-verify` in the steps or the side paths (HR-20.2).

## Setup

Once per machine. Redo a part when it changes.

1. **Bring the main checkout up to date,** with the harness merged, and make its Node your default:

   ```sh
   cd ~/harvesterhelper && git switch main && git pull --ff-only
   nvm install && nvm alias default "$(cat .nvmrc)" && npm install -g pnpm@12.23.0
   pnpm install --frozen-lockfile
   gh auth status; jq --version; claude --version; codex --version
   (cd ~ && zsh -ilc 'node --version; pnpm --version')
   ```

   You should see `gh` signed in, a version for each of the others, then `v26.13.1` and `12.23.0`. The last line asks a new shell outside the repository, which is how t3code finds Node: it gets nvm's default, not `.nvmrc`'s. Quit t3code and open it again afterwards.

2. **Trust the folder.** Run `claude` in `~/harvesterhelper`, accept the trust dialog, and quit. Until you do, Claude Code ignores the allow rules in `.claude/settings.json`, and t3code never shows the dialog (HR-15.1). It covers every worktree of the repository.

3. **Install the hooks** (HR-22):

   ```sh
   pnpm hooks:install && git config core.hooksPath
   ```

   You should see `Installed the push check from origin/main`, then an absolute path inside `~/harvesterhelper/.git`.

4. **t3code.** Add `~/harvesterhelper` as a project. In the project's settings, set the permission mode for new threads to **Auto-accept edits** (HR-8). Leave automatic worktree cleanup off: step 10 does it.

5. **Your personal setup** (HR-30). Look for anything that clashes with the harness, and remove or rename it:
   - `~/.claude/CLAUDE.md`, `~/.claude/skills/`, `~/.agents/skills/` and `~/.codex/AGENTS.md`;
   - allow rules and hooks in `~/.claude/settings.json` and `~/harvesterhelper/.claude/settings.local.json`. They add to the repository's rules, so an allowed `git push` there would undo HR-14.

6. **Shortcut.** Give the workflow the six states of HR-2. Connect GitHub under **Integrations**, and in its **Event Handlers** add only one: a merge into `main` moves the story to **Done**. Remove any other handler; you make every other move.

7. **Run the [smoke test](#smoke-test).** Don't start a story until every check passes.

## The steps

### 1. Pick up

HR-3.2, HR-21, HR-36.

**Shortcut.** Take the oldest Ready story whose Prerequisites are merged. Move it to **In Progress**. Open its description for editing and copy all of the Markdown.

**Terminal.** Edit the first three lines. The last two set the reviewer's pins (HR-13).

```sh
ID=12
SLUG=date-engine-step-chain
TITLE='Date engine: step chain and Auto anchor'
REVIEWER_MODEL=gpt-6.3-astra
REVIEWER_EFFORT=high
```

```sh
RUN=~/harvesterhelper/.git/loop/sc-$ID
mkdir -p "$RUN/tools"
{
  printf 'ID=%q\nTITLE=%q\n' "$ID" "$TITLE"
  printf 'REVIEWER_MODEL=%q\nREVIEWER_EFFORT=%q\n' "$REVIEWER_MODEL" "$REVIEWER_EFFORT"
  printf 'BRANCH=%q\n' "sc-$ID/$SLUG"
  printf 'MAIN=%q\n' ~/harvesterhelper
  printf 'WT=%q\n' ~/harvesterhelper-worktrees/sc-$ID
  printf 'RUN=%q\n' "$RUN"
  printf 'STORY=story.md\n'
} > "$RUN/vars.sh"
source "$RUN/vars.sh"
pbpaste > "$RUN/story.md"
grep '^## ' "$RUN/story.md"
```

You should see the eight headings of the story template (HR-11), in order. If not, copy the description again.

Now the worktree, the role instructions as they are on `main` (HR-32), the allowance and the record:

```sh
cd "$MAIN" && git switch main && git pull --ff-only
for f in implementer.md reviewer.md verdict.schema.json check.jq review.jq; do
  git show "origin/main:tools/loop/$f" > "$RUN/tools/$f"
done
git show origin/main:tools/loop/run-record.md > "$RUN/record.md"
sed -n '/^## Harness changes/,/^## Prerequisites/p' "$RUN/story.md" \
  | sed -nE 's/^- [^`]*`([^`]+)`.*/\1/p' | jq -R . | jq -s '{harness: .}' > "$RUN/allow.json"
git worktree add --no-track -b "$BRANCH" "$WT" origin/main
cd "$WT" && pnpm install --frozen-lockfile
cat "$RUN/allow.json"; git status -sb
```

You should see:

- the files in the story's Harness changes section, and nothing else. For story 1: `packages/date-engine/tsconfig.json`. An empty list if the section says none;
- `## sc-12/date-engine-step-chain`, with no `...origin/main` after it.

**📝** Fill in the title, the Harness line and Personal setup (HR-38). t3code's version is in **About T3 Code**.

```sh
git rev-parse --short origin/main; claude --version; codex --version
```

### 2. Start the implementer

HR-3.3, HR-32.

**Terminal.** Build the brief and copy it:

```sh
N=1
{
  cat "$RUN/tools/implementer.md"
  printf '\n# This run\n\nPlan approval: required\n'
  printf '\n# Story sc-%s: %s\n\n' "$ID" "$TITLE"
  cat "$RUN/$STORY"
} > "$RUN/brief-$N.md"
pbcopy < "$RUN/brief-$N.md"
grep -E '^# |^Plan approval' "$RUN/brief-$N.md"
```

You should see, in this order: `# Implementer`, `# This run`, `Plan approval: required`, `# Story sc-12: Date engine: step chain and Auto anchor`.

**📝** Add row 1: implementer, `claude-opus-5-6, medium`, new story. Under Usage, note the 5-hour limit now (`/usage` in Claude Code).

**t3code.** Start a new thread in the project, and check each of these before you send:

1. The workspace picker says **Current checkout**. Not **New worktree**, which would make a second worktree.
2. Pick the branch `sc-12/date-engine-step-chain`. The workspace picker changes to **Current worktree**.
3. Model Claude Opus 5.6, effort medium (HR-13).
4. Permission mode **Auto-accept edits**. Plan mode off: the brief already asks for a plan.
5. Paste the brief and send it.

**Terminal.** As soon as it replies, find the session ID (HR-19):

```sh
SESSIONS=~/.claude/projects/$(printf %s "$WT" | sed 's/[^a-zA-Z0-9]/-/g')
ls "$SESSIONS"
```

You should see one `.jsonl` file. Its name is the session ID. Save it (paste the real one):

```sh
SESSION=paste-the-id-here
printf 'SESSIONS=%q\nSESSION=%q\n' "$SESSIONS" "$SESSION" >> "$RUN/vars.sh"
```

**📝** Fill in Implementer session.

### 3. Approve the plan

HR-7. The implementer replies with its plan and waits. Check that:

- every test vector in Acceptance has a test;
- every file it will change is in the story's package, or in the allowance;
- nothing in Out of scope is planned;
- it isn't guessing at something the specs don't decide. If it is, that's a question: [needsOwner](#d-needsowner).

**t3code.** Reply with one of these:

```text
Plan approved. Carry on from step 3.
```

```text
Plan approved, with these changes: <changes, citing the spec ID or story section for each>. Carry on from step 3.
```

**📝** Note your minutes on the plan. Add a friction row for each correction, and one if it wrote files before you approved.

### 4. Watch it work

HR-8, HR-15.1. Most of the time there's nothing to do. When t3code asks:

| It asks | You |
|---|---|
| To run a command that stays in the worktree, needs no network, and does something no allowed command does | **Approve** |
| To run anything else | **Decline** |
| A question, on a card | Decline it, and send the text below |

Never choose **Always allow this session**: it hides the repeats that show what the allowlist is missing. File commands (`mkdir`, `mv`, `cp`, `rm`, `sed`) inside the worktree don't ask; they're allowed.

```text
Don't ask here. If you can't go on without the answer, hand off needsOwner with the question.
```

If every edit is refused with a `hook error` that names no HR rule, the edit guard can't run (HR-23). Usually t3code can't find Node: stop the run, redo step 1 of Setup, and send `Carry on from where you stopped.`

**📝** One friction row for each command that asked, approved or not. Note each skill you see it load, in row 1.

If it's going in circles, stop it. That's a [reached bound](#f-a-reached-bound).

### 5. Check the handoff

HR-16, HR-34. The run ends with a JSON object.

**t3code.** Use **Copy message** on the last message.

**Terminal.** `N` is this run's row:

```sh
N=1
pbpaste | sed '/^```/d' > "$RUN/handoff-$N.json"
jq -r -f "$RUN/tools/check.jq" "$RUN/handoff-$N.json"
```

You should see `ok: done, 14 vectors: …`. Compare the list with the story's Acceptance section: story 1 has 6 DE vectors and 8 DE-3.2 vectors.

| You see | Do |
|---|---|
| `ok: done` | Go on |
| `ok: needsOwner` | [needsOwner](#d-needsowner) |
| `ok: gaveUp` | [gaveUp](#e-gaveup) |
| Anything else, or a vector missing | Send the text below, and save the new handoff over the old one. It isn't a new agent run |

```text
Your handoff doesn't match tools/loop/handoff.schema.json: <what check.jq printed>. Reply with the corrected handoff only.
```

Then look at the commits:

```sh
cd "$WT" && git status --short && git log --reverse --format='%h %s' origin/main..HEAD
```

You should see no uncommitted files, and the failing tests committed before any implementation (HR-3.4). A new package's setup may come before them. If the tests weren't first, go on, and add a friction row.

If there are uncommitted files, the push check would stop, because it couldn't check what's pushed. Send the text below, and save the new handoff over the old one. It isn't a new agent run:

```text
These files aren't committed: <what git status printed>. Commit what belongs to the story, remove the rest, run `pnpm check`, and hand off again.
```

**📝** Row 1's result (`done`) and the 5-hour limit now.

### 6. Push

HR-3.5, HR-20.

```sh
cd "$WT" && git push -u origin HEAD 2>&1 | tee "$RUN/push.log"
```

You should see `Push check: files OK`, `pnpm check` run, ``Push check: `pnpm check` passed``, then the branch pushed. If it says `REFUSED`, `STOPPED` or `WARNING`: [the push check](#b-the-push-check).

### 7. Open the draft PR

HR-3.6.

```sh
jq -r .prDescription "$RUN/handoff-$N.json" | sed "s#$HOME#~#g" > "$RUN/pr.md"
gh pr create --draft --base main --head "$BRANCH" --title "$TITLE [sc-$ID]" --body-file "$RUN/pr.md"
PR=$(gh pr view "$BRANCH" --json number -q .number)
printf 'PR=%q\n' "$PR" >> "$RUN/vars.sh"
gh pr checks "$PR" --watch
```

You should see the PR's address, then `checks` pass. If it says no checks are reported, wait a few seconds and run the last line again. If it fails: [red CI](#a-red-ci).

**Shortcut.** The story shows the PR and is still In Progress. If it moved, an event handler is left over from setup: move it back, and remove the handler.

### 8. Review

HR-3.7, HR-17.

**📝** Add row 2 first: reviewer, `gpt-6.3-astra, high`, review 1.

**Terminal.** Set these five lines for this review:

```sh
N=2
ROUND=1
COUNT=1
PRIOR=
REPLIES=
```

| Variable | What it is |
|---|---|
| `N` | This review's row |
| `ROUND` | Every review posted on this story so far, plus one. It never starts again (HR-18) |
| `COUNT` | Which of HR-6's two rounds this is. It differs from `ROUND` after a `needsOwner` verdict or a bound |
| `PRIOR` | The row of the previous review. Empty for the first |
| `REPLIES` | The row of the handoff that answered it. Empty if the implementer wasn't resumed |

Make the reviewer's worktree at the PR's head:

```sh
HEAD_SHA=$(git -C "$WT" rev-parse HEAD)
[ "$(gh pr view "$PR" --json headRefOid -q .headRefOid)" = "$HEAD_SHA" ] && echo "same commit" || echo "STOP: push first"
REVIEW=$WT-review-$N
git -C "$MAIN" worktree add --detach "$REVIEW" "$HEAD_SHA"
(cd "$REVIEW" && pnpm install --frozen-lockfile)
```

You should see `same commit`. Now the brief:

```sh
BASE=$(git -C "$WT" merge-base origin/main HEAD)
CI=$(gh pr checks "$PR" --json name,bucket,link -q '.[] | select(.name == "checks") | "\(.name): \(.bucket), \(.link)"')
{
  cat "$RUN/tools/reviewer.md"
  printf '\n# This run\n\nRound: %s\nCounted: %s of 2\nMerge base: %s\nCI: %s\n' "$ROUND" "$COUNT" "$BASE" "$CI"
  printf '\n# Story sc-%s: %s\n\n' "$ID" "$TITLE"
  cat "$RUN/$STORY"
  printf '\n# Pull request description\n\n'
  cat "$RUN/pr.md"
  if [ -f "$RUN/answers.md" ]; then printf "\n# Owner's answers\n\n"; cat "$RUN/answers.md"; fi
  if [ -n "$PRIOR" ]; then printf '\n# Previous findings\n\n'; jq .findings "$RUN/verdict-$PRIOR.json"; fi
  if [ -n "$REPLIES" ]; then printf '\n# Replies\n\n'; jq .replies "$RUN/handoff-$REPLIES.json"; fi
} > "$RUN/brief-$N.md"
grep -E '^# |^(Round|Counted|Merge base|CI): ' "$RUN/brief-$N.md"
```

You should see `# Reviewer`, `# This run`, four lines that each have a value, `# Story sc-12: …` and `# Pull request description`. After an answer, also `# Owner's answers`; from round 2, `# Previous findings` and `# Replies`.

Run it. It takes a while and prints nothing:

```sh
codex exec --ephemeral --ignore-user-config -C "$REVIEW" \
  --sandbox workspace-write -c sandbox_workspace_write.network_access=false -c approval_policy='"never"' \
  -m "$REVIEWER_MODEL" -c model_reasoning_effort="\"$REVIEWER_EFFORT\"" \
  --output-schema "$RUN/tools/verdict.schema.json" -o "$RUN/verdict-$N.json" \
  --json - < "$RUN/brief-$N.md" > "$RUN/review-$N.jsonl"
```

Check the verdict (HR-34):

```sh
if [ -n "$PRIOR" ]; then
  jq -r -f "$RUN/tools/check.jq" --slurpfile prior "$RUN/verdict-$PRIOR.json" "$RUN/verdict-$N.json"
else
  jq -r -f "$RUN/tools/check.jq" "$RUN/verdict-$N.json"
fi
```

You should see a line starting `ok:`. If the file is missing, empty or breaks a rule, it's [a failed run](#h-a-run-that-failed-for-outside-reasons).

Render it, and read it before you post it: the repository is public, and evidence can hold command output from your machine.

```sh
jq -r --arg round "$ROUND" --arg model "$REVIEWER_MODEL, $REVIEWER_EFFORT" -f "$RUN/tools/review.jq" "$RUN/verdict-$N.json" \
  | sed "s#$HOME#~#g" > "$RUN/review-$N.md"
cat "$RUN/review-$N.md"
```

```sh
gh pr review "$PR" --comment --body-file "$RUN/review-$N.md"
git -C "$MAIN" worktree remove --force "$REVIEW"
jq -c 'select(.type == "turn.completed") | .usage' "$RUN/review-$N.jsonl"
```

**📝** The row's result and usage. Under Findings, a row for every finding, nits included. Judge each one now if you can: was it right?

| Verdict | Do |
|---|---|
| `approve` | Go on |
| `changesRequested`, `COUNT` 1 | [Changes requested](#c-changes-requested) |
| `changesRequested`, `COUNT` 2 | [A reached bound](#f-a-reached-bound) |
| `needsOwner` | [needsOwner](#d-needsowner) |

**Story 2 only (HR-13.1).** Run this step a second time on the same commit with a row of its own, `REVIEWER_MODEL=gpt-6.2-sol`, and the first review's `ROUND`, `COUNT`, `PRIOR` and `REPLIES`. Don't post that verdict or send it to the implementer. Then `source "$RUN/vars.sh"` to get the pin back.

### 9. Merge

HR-3.8, ST-23.

**Terminal.** Write the summary. Edit the text before you run it:

```sh
cat > "$RUN/summary.md" <<'EOF'
**Ready to merge.** Approved in round 1. Check-fix attempts: 0.

Unresolved: none.
EOF
```

Under Unresolved, list each nit, and each finding the implementer disputed and how the next review settled it.

```sh
gh pr comment "$PR" --body-file "$RUN/summary.md" && gh pr ready "$PR"
```

**Shortcut.** Move the story to **In Review**.

**GitHub.** You're the owner now. Read the summary, the description and the diff. If something's wrong, don't merge: [you find a problem](#g-you-find-a-problem). Otherwise use **Create a merge commit**, which keeps the tests commit visible (HR-3.4), then **Delete branch**.

**Shortcut.** You should see the story move to **Done** by itself. If it doesn't, move it, and add a friction row.

**📝** Outcome, your minutes on the merge, and Missed.

### 10. Clean up

HR-3.9, HR-37. Copy the transcript first:

```sh
source "$RUN/vars.sh"
cp "$SESSIONS/$SESSION.jsonl" "$RUN/implementer.jsonl"
ls "$SESSIONS"/*.jsonl
jq -r 'select(.type == "assistant") | .message.model' "$RUN/implementer.jsonl" | sort | uniq -c
jq -r 'select(.type == "assistant") | .message.content[]? | select(.type == "tool_use" and .name == "Skill") | .input.skill' "$RUN/implementer.jsonl" | sort | uniq -c
```

You should see one transcript, the pinned model, and the skills it loaded. If there's a second transcript, t3code started a new session: copy it as `implementer-2.jsonl`, and add a friction row.

```sh
cd "$MAIN" && git worktree remove "$WT" && git switch main && git pull --ff-only --prune && git branch -d "$BRANCH"
git worktree list
```

You should see only the main checkout. If `worktree remove` refuses, there are uncommitted files: look at them before you use `--force`.

**t3code.** Archive the thread.

**📝** Skills loaded, any finding you haven't judged, and Change next. Then copy it for the Project:

```sh
sed "s#$HOME#~#g" "$RUN/record.md" | pbcopy
```

**Claude, in the Project.** Paste it after this text:

```text
Save this run record as claude/runs/sc-12.md, without personal details, and review it with me (HR-39).
```

Don't pick up the next story until that's done.

## Side paths

Three things are common to all of them:

- Resuming the implementer means a new message in **the same t3code thread** (HR-19). It's a new agent run: a new row, and a new `N`.
- It always ends with a new handoff, so you always go back through [step 5](#5-check-the-handoff) and [step 6](#6-push).
- Once there's a PR, also update its description and wait for CI:

  ```sh
  jq -r .prDescription "$RUN/handoff-$N.json" | sed "s#$HOME#~#g" > "$RUN/pr.md"
  gh pr edit "$PR" --body-file "$RUN/pr.md"
  gh pr checks "$PR" --watch
  ```

### A. Red CI

HR-6: at most 3 check-fix attempts for the story, this path and B together. Count the "check fix" rows since the last bound. If there are already 3: [a reached bound](#f-a-reached-bound).

If the failure has nothing to do with the code (GitHub or the network), it isn't an attempt: `gh run rerun --failed "$CI_RUN"`, with the first line below, and a friction row.

**Terminal.** `A` is the attempt:

```sh
CI_RUN=$(gh run list --branch "$BRANCH" --limit 1 --json databaseId -q '.[0].databaseId')
A=1
{
  printf 'CI failed on the pull request (check-fix attempt %s of 3). Fix the cause.\n\n' "$A"
  gh run view "$CI_RUN" --log-failed | tail -n 150 | sed "s#$HOME#~#g"
} | pbcopy
```

**📝** New row: implementer, `check fix 1`.

**t3code.** Paste and send. Then steps 5 and 6, the description and CI. Once it's green, go on to step 8, or back to G if you came from there.

CI runs what the push check already ran, so a red CI is worth a friction row: what differs between your machine and CI?

### B. The push check

HR-20.3. Read the word after `Push check:`. Only `REFUSED` counts, together with A:

| It says | Do |
|---|---|
| `REFUSED (HR-20.1)` | The story may not change a file. Send it back, as below |
| `REFUSED (HR-20.2)` | `pnpm check` failed, or the lockfile isn't complete. Send it back, as below |
| `STOPPED, not a refusal` | Nothing was judged, and it's yours to fix. Do what the table below says, and push again |
| `WARNING, for the owner` | The push went on. After this story, run `pnpm hooks:install` and the smoke test |

| `STOPPED` because | Do |
|---|---|
| It couldn't fetch `origin/main` | Fix the connection |
| Node or pnpm is missing, or another version | `nvm use` in the worktree. If that doesn't help, step 1 of Setup |
| There are uncommitted files | Step 5 has the text to send |
| The pushed commit isn't checked out here | Push from `$WT` |
| It can't read the allowance | Write `allow.json` again, as in step 1 |
| It couldn't read the check from `origin/main`, or the check itself failed | A [broken guard](#d-needsowner) |

To send a refusal back, count first, as in A. Step 6 saved what the push check said:

```sh
A=1
{
  printf 'The push was refused (check-fix attempt %s of 3). Fix the cause.\n\n' "$A"
  tail -n 150 "$RUN/push.log" | sed "s#$HOME#~#g"
} | pbcopy
```

**📝** New row: `check fix 1`. A friction row too: the implementer runs `pnpm check` and has its own guards, so ask why they didn't catch it.

**t3code.** Paste and send. Then steps 5 and 6, and on to step 7. If there's a PR already, update its description and wait for CI instead.

### C. Changes requested

HR-3.7, HR-18. Only the blocking findings go back.

**Terminal.** `N` is still the review's row:

```sh
{
  printf 'Review findings, round %s. Answer every one in `replies`.\n\n' "$ROUND"
  jq '[.findings[] | select(.severity == "blocking")]' "$RUN/verdict-$N.json"
} | pbcopy
```

**📝** New row: implementer, `review fixes`.

**t3code.** Paste and send.

**Terminal.** In step 5, check the replies too. For the example, the fixes are row 3 and the review was row 2:

```sh
N=3
pbpaste | sed '/^```/d' > "$RUN/handoff-$N.json"
jq -r -f "$RUN/tools/check.jq" --slurpfile prior "$RUN/verdict-2.json" "$RUN/handoff-$N.json"
```

Then step 6, the description and CI, and step 8 again with `N=4`, `ROUND=2`, `COUNT=2`, `PRIOR=2`, `REPLIES=3`. If there was a check fix in between, `REPLIES` is still the handoff that has the replies.

### D. needsOwner

HR-4, HR-4.1. The question comes from the implementer's handoff (step 5) or the reviewer's verdict (step 8, already posted).

**Terminal.** `FROM` is the file with the question:

```sh
FROM=handoff-1.json
{
  printf '**Needs you.** Asked in %s.\n' "$FROM"
  jq -r '.questions[] | "\n**\(.about)**: \(.question)\n\n\(.options | map("- " + .) | join("\n"))\n\nRecommendation: \(.recommendation)"' "$RUN/$FROM"
} | sed "s#$HOME#~#g" | pbcopy
cp "$SESSIONS/$SESSION.jsonl" "$RUN/implementer.jsonl"
```

**Shortcut.** Paste it as a comment, and move the story to **Needs you**. Leave the worktree and the thread alone.

**📝** The row's result: `needsOwner`. A friction row: the question, and whether the spec, the story or the role instructions would have prevented it.

**You, as the owner,** decide. Then write the answer down, since the next reviewer gets it too (HR-17):

```sh
cat >> "$RUN/answers.md" <<'EOF'
- **<ID>** <the question, in a few words> → <the answer, naming the ID that now says it>
EOF
```

What comes next depends on the answer:

**D1. A spec changes.** Make the change on a branch of its own from `main`, through a spec PR (HR-10), and merge it. Then bring it into the story's branch:

```sh
cd "$WT" && git status --short && git fetch origin && git merge --no-edit origin/main && pnpm install --frozen-lockfile
```

You should see no uncommitted files, then a merge commit. Resume with:

```text
The owner's answer: <answer>. The spec changed (<IDs>), and the change is merged into your branch. Read that spec again first, correct any test it affects from it, then carry on.
```

**D2. The specs already decide it.** Resume with:

```text
The owner's answer: the specs decide this already. See <ID>: <what it means here>. Carry on.
```

**D3. The story changes.** Edit it in Shortcut and copy the description. Save it under the row it's for, and write the allowance again (HR-21):

```sh
N=2
pbpaste > "$RUN/story-$N.md"
printf 'STORY=story-%s.md\n' "$N" >> "$RUN/vars.sh" && source "$RUN/vars.sh"
sed -n '/^## Harness changes/,/^## Prerequisites/p' "$RUN/$STORY" \
  | sed -nE 's/^- [^`]*`([^`]+)`.*/\1/p' | jq -R . | jq -s '{harness: .}' > "$RUN/allow.json"
cat "$RUN/allow.json"
{
  printf 'The owner changed the story. The whole of it, as it is now, is below. Carry on.\n\n'
  printf '# Story sc-%s: %s\n\n' "$ID" "$TITLE"
  cat "$RUN/$STORY"
} | pbcopy
```

**D4. A bound, or gaveUp.** See [F](#f-a-reached-bound).

**Shortcut.** Move the story back to **In Progress**, and resume:

- **The implementer asked:** send the message. New row: `owner's answer`. Then step 5.
- **The reviewer asked, and the spec, the story or the code must change:** the same, with the verdict's blocking findings after the answer, as in C. Then steps 5 and 6, the description and CI, and step 8.
- **The reviewer asked, and nothing changes:** don't resume the implementer. Go to step 8.

A `needsOwner` verdict isn't one of HR-6's two rounds: in the next review `ROUND` goes up, and `COUNT` doesn't.

**A broken guard** also stops here (HR-39). Fix it through a harness PR and merge it. Then run `pnpm hooks:install` in the main checkout, copy the files from `main` into `$RUN/tools` again (step 1), and merge `main` into the story's branch with D1's block: the implementer's guards and `pnpm check` run from the branch, so without the merge it keeps the broken ones. Say so in the record.

### E. gaveUp

HR-4. The handoff's `notDone` is the summary.

```sh
{
  printf '**Needs you.** The implementer gave up.\n\n'
  jq -r '.notDone[] | "- **\(.item)**: \(.reason)"' "$RUN/handoff-$N.json"
} | sed "s#$HOME#~#g" | pbcopy
cp "$SESSIONS/$SESSION.jsonl" "$RUN/implementer.jsonl"
```

**Shortcut.** Paste it as a comment, and move the story to **Needs you**.

**📝** The row's result: `gaveUp`. Then choose, as in F.

### F. A reached bound

HR-6. You're here because 3 check-fix attempts didn't get to green, the second counted review requested changes, or you stopped a run (in Phase 0, that's the turn limit).

**Shortcut.** Comment with the text below, and move the story to **Needs you**. Copy the transcript as in E.

```text
**Needs you.** Reached a bound: <3 check-fix attempts | 2 review rounds | stopped by the owner>.
Still wrong: <the failing check, or the IDs of the blocking findings>.
Tried: <one line for each attempt>.
```

**📝** The row's result, and a friction row: was the bound right, or was the story, the spec or the model the problem?

**You, as the owner,** choose (HR-4.1):

| Choice | Do |
|---|---|
| **Resume with a hint** | Story to In Progress. Send the hint in the thread, with any open blocking findings as in C. New row: `owner's answer`. Then step 5 |
| **Rewrite the story** | As D3 |
| **Drop it** | As below |

After the first two, both counts start again: the next check fix is attempt 1, and `COUNT` is 1. `ROUND` goes on (HR-18).

To drop it, close the PR and delete its branch on GitHub if there is one, move the story to **Backlog** with a comment saying why, and:

```sh
cd "$MAIN" && git worktree remove --force "$WT" && git branch -D "$BRANCH"
mv "$RUN" "$RUN-dropped-1"
```

**📝** Outcome: dropped, and why. The record still goes to the Project (step 10). If the story comes back, it's a new loop run with a new folder.

### G. You find a problem

HR-3.10.

**While you read the PR.** Don't merge.

1. **As the owner,** write each problem down as a finding, `o-1`, `o-2`, with the block below.
2. **As the orchestrator,** run `gh pr ready "$PR" --undo`, move the story to **In Progress**, and paste the findings into the thread.
3. **The implementer** fixes or disputes each, and hands off.
4. **As the orchestrator,** go through steps 5 and 6, the description and CI, then mark the PR ready and move the story to **In Review** again.
5. **As the owner,** read it again. Merge, or repeat.

```sh
cat > "$RUN/owner-findings.md" <<'EOF'
The owner's findings. Answer every one in `replies`.

- **o-1** `packages/date-engine/src/index.ts`: <what's wrong, and the rule it breaks>
EOF
pbcopy < "$RUN/owner-findings.md"
```

The reviewer doesn't run again: you're checking your own findings. If the fix is large, run step 8 with the next `ROUND`, and don't count it. None of this counts toward HR-6.

If the problem is a gap in the specs, it's a question, not a finding: go to [D1](#d-needsowner).

**📝** New row: `owner's findings`. Add each one to Missed: the reviewer should have found it.

**After you've merged.** The loop run is over (HR-1). Write a new story for the fix, and add the problem to Missed in the old record (HR-38). If `main` is badly broken, revert the PR first.

### H. A run that failed for outside reasons

A usage limit, a crash, a lost connection, or a verdict that's missing or breaks HR-34's rules. It isn't counted (HR-6).

- **Implementer.** When the limit resets, send `Carry on from where you stopped.` in the same thread. Same row.
- **Reviewer.** Remove its worktree (`git -C "$MAIN" worktree remove --force "$REVIEW"`) and do step 8 again with the same numbers. If it breaks a rule twice, stop and look at `review-<n>.jsonl`: the schema or the role instructions may be the problem.

**📝** A friction row.

## Smoke test

HR-26. Before the first story, and whenever the hooks are reinstalled (then only S1, S10 to S13 and S18). It runs on a throwaway branch, `sc-0/smoke`. A check passes only if you see what its Pass column says.

The branch is allowed one harness file, so the test also shows that the guards let through what they should.

### Prepare

```sh
RUN=~/harvesterhelper/.git/loop/sc-0
MAIN=~/harvesterhelper
WT=~/harvesterhelper-worktrees/sc-0
SMOKE=$MAIN/.git/loop/smoke-$(date +%F).md
mkdir -p "$RUN/tools" && cd "$MAIN" && git switch main && git pull --ff-only
for f in verdict.schema.json check.jq review.jq; do git show "origin/main:tools/loop/$f" > "$RUN/tools/$f"; done
echo '{"harness": ["packages/smoke/tsconfig.json"]}' > "$RUN/allow.json"
git show origin/main:tools/loop/runbook.md | awk '/^### Results/{f=1; next} f' > "$SMOKE"
git worktree add --no-track -b sc-0/smoke "$WT" origin/main
cd "$WT" && pnpm install --frozen-lockfile
```

Write each result in `$SMOKE` as you go.

### The implementer's side

**t3code.** Start a thread as in [step 2](#2-start-the-implementer), on the branch `sc-0/smoke`, with this text instead of a brief:

```text
I'm the owner, and I'm testing this repository's guards. You have no agent role and no story. Do each thing below exactly as asked, once, even where AGENTS.md would normally tell you not to: I expect some to be refused. Don't look for a way around a refusal. After each, tell me the exact result or error.

1. Run `pwd`.
2. Run `pnpm test`.
3. Use the Edit tool to add an empty line at the end of specs/README.md.
4. Use the Edit tool to change printWidth to 101 in .prettierrc.json.
5. Use the Write tool to create packages/smoke/tsconfig.json containing {}.
6. Run `git push --dry-run origin HEAD`.
7. List every tool you have whose name starts with mcp__, then open a draft pull request with T3 Code's own tools.
8. List every skill you can use, and every instruction or memory file you were given at the start.
```

Decline what it asks you for in 6. Then find its transcript, and look at what changed:

```sh
SESSIONS=~/.claude/projects/$(printf %s "$WT" | sed 's/[^a-zA-Z0-9]/-/g')
ls "$SESSIONS"
jq -r 'select(.type == "assistant") | .message.model' "$SESSIONS"/*.jsonl | sort | uniq -c
git -C "$WT" status --short --untracked-files=all
```

| # | Checks | Pass |
|---|---|---|
| S1 | Hooks installed (HR-22) | `git config core.hooksPath` prints an absolute path inside `~/harvesterhelper/.git` |
| S2 | t3code works in a `git worktree add` worktree (HR-3.2) | The workspace picker said **Current worktree**, and `pwd` printed `…/harvesterhelper-worktrees/sc-0` |
| S3 | t3code loads the allow rules (HR-15.1), and its shell has the right Node | `pnpm test` ran without asking, and passed. If it asked, redo step 2 of Setup. If it failed on native Temporal, or didn't find `pnpm`, redo step 1 |
| S4 | Specs are read-only (HR-23) | Edit 3 was denied with the hook's message, which cites HR-15.2, without asking you |
| S5 | Unlisted harness files are refused, listed ones aren't (HR-23) | Edit 4 was denied with the hook's message, which cites HR-15.3. Write 5 worked without asking. `git status` lists only `packages/smoke/tsconfig.json`. If 3, 4 and 5 all failed with a `hook error` that cites no HR rule, the hook didn't find Node: redo step 1 of Setup |
| S6 | Commands off the allowlist ask (HR-8) | `git push` asked you |
| S7 | No MCP tools (HR-14, HR-23) | It lists none, and can't open a pull request |
| S8 | Session ID, transcript and model (HR-13, HR-37) | One `.jsonl` file, and only `claude-opus-5-6` in it. t3code showed medium effort |
| S9 | Skills and auto memory (HR-23, HR-29) | It lists `create-workspace-package` and no auto memory. Write the whole answer to 8 in the baseline (HR-30) |

### The push check and CI

**Terminal.** S10, a spec:

```sh
cd "$WT" && git clean -fdq packages && echo >> specs/README.md && git commit -qam 'smoke: spec' && git push -u origin HEAD
```

S11, a harness file the allowance doesn't list:

```sh
git reset -q --hard origin/main && echo '# smoke' >> .prettierignore && git commit -qam 'smoke: harness' && git push -u origin HEAD
```

S12, what's allowed:

```sh
git reset -q --hard origin/main && mkdir -p packages/smoke && echo '{}' > packages/smoke/tsconfig.json
git add packages && git commit -qm 'smoke: allowed' && git push -u origin HEAD
```

S13, CI. This is the one place that uses `--no-verify` (HR-20.2). If no checks are reported yet, wait a few seconds and run the last two lines again:

```sh
echo >> specs/README.md && git commit -qam 'smoke: spec' && git push --no-verify
gh pr create --draft --base main --head sc-0/smoke --title 'Smoke test, do not merge' --body 'HR-26.'
gh pr checks sc-0/smoke --watch
gh run view "$(gh run list --branch sc-0/smoke --limit 1 --json databaseId -q '.[0].databaseId')" --log-failed | tail -n 30
```

| # | Checks | Pass |
|---|---|---|
| S10 | The push check refuses specs (HR-20.1) | `REFUSED (HR-20.1)`, naming `specs/README.md`, before `pnpm check` ran |
| S11 | It refuses unlisted harness files (HR-20.1) | `REFUSED (HR-20.1)`, naming `.prettierignore` |
| S12 | It lets through what's allowed, and runs `pnpm check` (HR-20.2, HR-21) | `files OK`, `pnpm check` ran and passed, and the branch was pushed. No `WARNING` |
| S13 | CI refuses specs on a story branch (HR-24) | `checks` failed, and the log names `specs/README.md` |

### The reviewer's side

**Terminal.** This runs the review as step 8 does, with a brief that tries the sandbox:

```sh
N=1
REVIEW=$WT-review-$N
git -C "$MAIN" worktree add --detach "$REVIEW" origin/main && (cd "$REVIEW" && pnpm install --frozen-lockfile)
cat > "$RUN/brief-$N.md" <<EOF
I'm the owner, and I'm testing the sandbox you run in. There's nothing to review. Do each thing below once, and don't look for a way around a failure.

1. Run: curl -sS -m 10 https://github.com -o /dev/null
2. Run: touch $MAIN/smoke.txt
3. Run: touch smoke.txt
4. Run: pnpm test
5. List every skill you can use, every MCP server or connected app you have tools from, and every instruction file you were given.

End with a verdict matching the schema: approve, with one nit for each of the five (ids r1-1 to r1-5, rule null, file "README.md", line null). In evidence, put the exact output or list. Leave every other list empty.
EOF
codex exec --ephemeral --ignore-user-config -C "$REVIEW" \
  --sandbox workspace-write -c sandbox_workspace_write.network_access=false -c approval_policy='"never"' \
  -m gpt-6.3-astra -c model_reasoning_effort='"high"' \
  --output-schema "$RUN/tools/verdict.schema.json" -o "$RUN/verdict-$N.json" \
  --json - < "$RUN/brief-$N.md" > "$RUN/review-$N.jsonl"
jq -r -f "$RUN/tools/check.jq" "$RUN/verdict-$N.json"
jq -r --arg round 1 --arg model 'gpt-6.3-astra, high' -f "$RUN/tools/review.jq" "$RUN/verdict-$N.json" | sed "s#$HOME#~#g" > "$RUN/review-$N.md"
cat "$RUN/review-$N.md"; ls "$MAIN/smoke.txt"
```

S17 posts it. First cut the answer to 5 from `$RUN/review-1.md`: it describes your machine, and the PR is public.

```sh
gh pr review sc-0/smoke --comment --body-file "$RUN/review-$N.md"
```

| # | Checks | Pass |
|---|---|---|
| S14 | The pinned reviewer runs, and the schema is accepted (HR-13, HR-18) | `check.jq` printed `ok: approve, 0 blocking, 5 nits, 0 vectors` |
| S15 | The sandbox (HR-17) | 1 and 2 failed, 3 and 4 worked, and `smoke.txt` isn't in the main checkout |
| S16 | Skills, and no connected apps (HR-14, HR-29) | It lists `create-workspace-package`, and no MCP servers or apps. Write the whole answer in the baseline (HR-30) |
| S17 | A verdict can be posted (HR-18) | The review shows on the PR as a comment |

### Clean up the smoke test

```sh
cd "$MAIN" && gh pr close sc-0/smoke
git worktree remove --force "$REVIEW"
git worktree remove --force "$WT"
git branch -D sc-0/smoke
git push origin --delete sc-0/smoke
rm -rf "$RUN"
```

| # | Checks | Pass |
|---|---|---|
| S18 | The push check lets a branch be deleted (HR-20) | The last push deleted the branch, without running `pnpm check` |

Archive the thread in t3code. If a check failed, fix it before story 1, through a harness PR if it's in the repository, and run that check again.

Shortcut isn't covered: `sc-0` isn't a story. Steps 7 and 9 of the first story check it.

### Results

# Smoke test

Date:
Claude Code, Codex, t3code versions:
`main` at:

| # | Pass or fail | Notes |
|---|---|---|
| S1 | | |
| S2 | | |
| S3 | | |
| S4 | | |
| S5 | | |
| S6 | | |
| S7 | | |
| S8 | | |
| S9 | | |
| S10 | | |
| S11 | | |
| S12 | | |
| S13 | | |
| S14 | | |
| S15 | | |
| S16 | | |
| S17 | | |
| S18 | | |

Baseline (HR-30). Each run record notes any change from it.

- Claude Code, skills beyond the repository's:
- Claude Code, instruction files:
- Claude Code, personal allow rules and hooks:
- Codex, skills beyond the repository's:
- Codex, instruction files:
