// The push check's file list (HR-20.1). pre-push.sh runs main's copy of this, in the worktree
// that is pushing, with the refs being pushed on stdin: one per line, as git gives them.
//
// Exits 0 when the push may go on, 10 when it's refused, and 11 when it stopped without
// judging anything. Any other code means this script itself failed.
import { readFileSync } from "node:fs";
import { changedFiles, git, readAllowance, refusal, storyOf } from "./story.ts";

const REFUSED = 10;
const STOPPED = 11;
const cwd = process.cwd();

const say = (text: string) => console.error(`Push check: ${text}`);
function stop(text: string): never {
  say(`STOPPED, not a refusal. ${text}`);
  process.exit(STOPPED);
}
const quote = (path: string) =>
  /^[\w./@-]+$/.test(path) ? path : `'${path.replaceAll("'", `'\\''`)}'`;

let refused = false;

for (const line of readFileSync(0, "utf8").split("\n")) {
  // The remote ref names the branch: for `git push origin HEAD` the local one is just "HEAD".
  const [, commit, remoteRef] = line.split(" ");
  if (commit === undefined || remoteRef === undefined) continue;
  const branch = remoteRef.replace(/^refs\/heads\//, "");
  const story = storyOf(branch);
  if (story === null) {
    say(`${branch} isn't a story branch, so any file may change.`);
    continue;
  }

  // `pnpm check` runs on the files here, so they have to be the ones being pushed.
  if (git(cwd, "rev-parse", "HEAD").trimEnd() !== commit) {
    stop(`The commit being pushed isn't the one checked out here. Push from ${story}'s worktree.`);
  }
  const uncommitted = git(cwd, "status", "--porcelain").trimEnd();
  if (uncommitted !== "") {
    stop(`There are uncommitted files, so the checks wouldn't see what's pushed:\n${uncommitted}`);
  }

  let allowance;
  try {
    allowance = readAllowance(cwd, story);
  } catch (error) {
    stop(`Can't read ${story}'s allowance (HR-21): ${(error as Error).message}`);
  }

  const base = git(cwd, "merge-base", "origin/main", commit).trimEnd();
  const files = changedFiles(cwd, [base, commit]);
  const problems = files.flatMap((path) => {
    const reason = refusal(path, allowance.harness);
    return reason === null ? [] : [{ path, reason }];
  });

  if (problems.length === 0) {
    say(`files OK. ${story} changed ${files.length}, none that it may not.`);
    continue;
  }
  refused = true;
  say(`REFUSED (HR-20.1). Story ${story} may not change these files:`);
  for (const { path, reason } of problems) console.error(`  ${path}: ${reason}`);
  console.error("Undo them, then commit:");
  const paths = problems.map(({ path }) => quote(path)).join(" ");
  console.error(`  git restore --source=${base.slice(0, 12)} --staged --worktree -- ${paths}`);
  console.error(
    "If the story should have allowed one, or a spec is wrong, hand off needsOwner instead.",
  );
  if (!allowance.found) {
    console.error(`For the owner: there is no allowance file at ${allowance.file} (HR-21).`);
  }
}

if (refused) process.exit(REFUSED);
