# sc-<id> <story title>

Outcome: <merged, PR #n | dropped, why>
Harness: main at <commit> · Claude Code <version>, Codex <version>, t3code <version>
Personal setup: <unchanged since the smoke test | what changed>
Implementer session: <session ID>

## Agent runs

| # | Agent role | Model, effort | Why it ran | Result | Usage | Skills loaded |
|---|---|---|---|---|---|---|
| 1 | implementer | | new story | | 5-hour limit __% → __% | |

Why it ran: new story · check fix <n> · review <n> · review fixes · owner's answer · owner's findings · review, not counted

A review's `<n>` is its round, which never starts again (HR-18). A check fix's starts again after a bound (HR-6).

## Findings

Every finding of every review, nits and uncounted reviews included.

| Agent run | Finding | Severity | Was it right? |
|---|---|---|---|

Missed: <what you, CI or a later story found that the reviewer didn't, or "nothing at merge">

## Friction

Add a row when it happens: a refused edit or push, a question, a command that asked for permission, a plan you corrected, a rule misread, a run that failed for outside reasons.

| What happened | What would have prevented it |
|---|---|

What would have prevented it: spec · story · AGENTS.md · role instructions · skill · guard · allowlist · nothing

My time: plan __ min, merge __ min

## Change next

<the harness changes this record asks for (HR-39), or "none">
