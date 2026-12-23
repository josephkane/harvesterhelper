// `pnpm hooks:install` (HR-22): installs the push check's launcher, as it is on origin/main,
// into the .git folder every worktree shares. Run it once per machine, and again when the push
// check warns that the installed hook differs from main's.
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { git } from "./story.ts";

const cwd = process.cwd();
git(cwd, "fetch", "--quiet", "--no-tags", "origin", "+refs/heads/main:refs/remotes/origin/main");
const launcher = git(cwd, "show", "origin/main:tools/guard/pre-push.sh");

const common = git(cwd, "rev-parse", "--path-format=absolute", "--git-common-dir").trimEnd();
const folder = join(common, "harness-hooks");
const hook = join(folder, "pre-push");
mkdirSync(folder, { recursive: true });
writeFileSync(hook, launcher);
chmodSync(hook, 0o755);
// Absolute: a relative path would run the hooks of whichever branch is pushed.
git(cwd, "config", "--local", "core.hooksPath", folder);

const main = git(cwd, "rev-parse", "--short", "origin/main").trimEnd();
console.log(`Installed the push check from origin/main (${main}): ${hook}`);
