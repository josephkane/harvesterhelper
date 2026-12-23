// What the guards share: which story a branch belongs to, what that story may change, and
// running git. Everything in this folder imports only Node's built-ins and its neighbors,
// because the push check runs it from a temporary folder with nothing installed (HR-22).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isHarnessFile, isSpec } from "./harness-files.ts";

/** `sc-12` for `sc-12/date-engine-step-chain`; null for a branch that isn't a story's (HR-3.2). */
export function storyOf(branch: string): string | null {
  return /^(sc-\d+)\/./.exec(branch)?.[1] ?? null;
}

export function git(cwd: string, ...args: string[]): string {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
}

/** Files changed between two commits. A moved file is listed at both its paths (HR-20.1). */
export function changedFiles(cwd: string, range: string[]): string[] {
  return git(cwd, "diff", "--name-only", "--no-renames", "-z", ...range)
    .split("\0")
    .filter((path) => path !== "");
}

export type Allowance = { file: string; found: boolean; harness: string[] };

/** The story's allowance (HR-21). No file allows nothing; a file that can't be read throws. */
export function readAllowance(cwd: string, story: string): Allowance {
  const common = git(cwd, "rev-parse", "--path-format=absolute", "--git-common-dir").trimEnd();
  const file = join(common, "loop", story, "allow.json");
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { file, found: false, harness: [] };
    }
    throw error;
  }
  const harness = (JSON.parse(text) as { harness?: unknown } | null)?.harness;
  if (!Array.isArray(harness) || !harness.every((path) => typeof path === "string")) {
    throw new Error('it has no "harness" list of paths');
  }
  return { file, found: true, harness };
}

/** Why the story may not change this file, or null when it may. */
export function refusal(path: string, allowed: string[]): string | null {
  if (isSpec(path)) return "specs are read-only on a story branch (HR-15.2)";
  if (isHarnessFile(path) && !allowed.includes(path)) {
    return "a harness file the story doesn't list (HR-15.3)";
  }
  return null;
}
