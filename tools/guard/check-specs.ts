// CI's guard (HR-24): a pull request from a story branch may not change specs/. It needs no
// allowance, and holds even where the push check was never installed.
//
// The branch names come from the environment, never written into the workflow's shell command:
// this repository is public, and a stranger chooses their branch's name.
import { isSpec } from "./harness-files.ts";
import { changedFiles, storyOf } from "./story.ts";

const head = process.env["HEAD_REF"] ?? "";
const base = process.env["BASE_REF"] ?? "";

if (storyOf(head) === null) {
  console.log("Not a pull request from a story branch, so specs/ may change.");
} else {
  // From the merge base, so a spec change merged in from main doesn't count (HR-4.1).
  const specs = changedFiles(process.cwd(), [`origin/${base}...HEAD`]).filter(isSpec);
  if (specs.length > 0) {
    console.error(`These specs changed on story branch ${head}:`);
    for (const path of specs) console.error(`  ${path}`);
    console.error("Specs change only in a pull request of their own (HR-10, HR-24).");
    process.exit(1);
  }
  console.log(`No specs changed on story branch ${head}.`);
}
