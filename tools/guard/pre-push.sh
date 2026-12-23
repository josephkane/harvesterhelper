#!/bin/sh
# The push check's launcher (HR-20, HR-22): git runs an installed copy of this on every push.
# `pnpm hooks:install` installs it. It runs main's copy of the file-list check, then the
# branch's `pnpm check`. Plain sh, because it has to be able to say that Node is missing.
#
# The word after "Push check:" says what to do, and the runbook relies on it (side path B):
# REFUSED goes back to the implementer; STOPPED and WARNING are for the owner.

say() { printf 'Push check: %s\n' "$*" >&2; }
stopped() {
  say "STOPPED, not a refusal. $*"
  exit 1
}

# Git gives one line per ref. A deleted branch has a commit of all zeros: nothing to check.
pushed=$(awk 'NF && $2 !~ /^0+$/')
[ -n "$pushed" ] || exit 0

git fetch --quiet --no-tags origin +refs/heads/main:refs/remotes/origin/main ||
  stopped "Couldn't fetch origin/main. Nothing was checked or pushed."

# In a worktree git sets GIT_DIR for its hooks. Left set, any test that runs git in a
# temporary folder would change this repository instead.
# shellcheck disable=SC2046
unset $(git rev-parse --local-env-vars)

tmp=$(mktemp -d) || stopped "Couldn't make a temporary folder."
trap 'rm -rf "$tmp"' EXIT
trap 'exit 1' HUP INT TERM

# Main's copy of the check, never the branch's (HR-22), without touching any checkout.
{ git archive --output="$tmp/guard.tar" origin/main tools/guard && tar -xf "$tmp/guard.tar" -C "$tmp"; } ||
  stopped "Couldn't read the check from origin/main."

cmp -s "$0" "$tmp/tools/guard/pre-push.sh" ||
  say "WARNING, for the owner. The installed hook differs from main's copy. After this story, run \`pnpm hooks:install\` and the smoke test."

want=$(git show origin/main:.nvmrc)
have=$(node --version 2>/dev/null) || have="none"
case $have in
"v${want%%.*}".*) ;;
*) stopped "Node ${want%%.*} is needed (.nvmrc), and this shell has: $have. Nothing was checked or pushed." ;;
esac
command -v pnpm >/dev/null || stopped "pnpm isn't on this shell's PATH. Nothing was checked or pushed."

printf '%s\n' "$pushed" | node "$tmp/tools/guard/check-push.ts"
code=$?
case $code in
0) ;;
10 | 11) exit 1 ;; # It has said why.
*) stopped "The check itself failed (exit $code); its output is above. Nothing was judged or pushed." ;;
esac

lockfile=$(git hash-object pnpm-lock.yaml)
if ! pnpm check; then
  say "REFUSED (HR-20.2). \`pnpm check\` failed; its output is above. Fix the cause and commit."
  exit 1
fi
if [ "$(git hash-object pnpm-lock.yaml)" != "$lockfile" ]; then
  say "REFUSED (HR-20.2). \`pnpm check\` had to update pnpm-lock.yaml, so what's committed is incomplete (HR-9.6). Commit the updated file."
  exit 1
fi
say "\`pnpm check\` passed."
