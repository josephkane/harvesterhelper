// The implementer's edit guard (HR-23): a Claude Code PreToolUse hook on the editing tools,
// set up in .claude/settings.json. Early feedback only; the push check is the boundary (HR-20).
//
// It acts only in a session started on a story branch, so the owner's own sessions can edit
// specs and harness files. It prints a decision only to refuse: staying silent leaves the edit
// to the normal permission rules. If it can't run at all, `onFailure: "block"` refuses the edit.
import { readFileSync, realpathSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { git, readAllowance, refusal, storyOf } from "./story.ts";

type HookInput = {
  cwd: string;
  tool_input: { file_path?: string; notebook_path?: string };
};

function refuse(reason: string): never {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: reason,
      },
    }),
  );
  process.exit(0);
}

/** Where a path really leads: links resolved, for a file that may not exist yet. */
function realPath(path: string): string {
  try {
    return realpathSync.native(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return join(realPath(dirname(path)), basename(path));
  }
}

const input = JSON.parse(readFileSync(0, "utf8")) as HookInput;

// The folder the session started in, not the current one, which an agent can change.
const session = process.env["CLAUDE_PROJECT_DIR"] ?? input.cwd;
const story = storyOf(git(session, "branch", "--show-current").trimEnd());

if (story !== null) {
  const target = input.tool_input.file_path ?? input.tool_input.notebook_path;
  if (target === undefined) refuse("The edit guard can't tell which file this changes (HR-23).");

  const root = realPath(git(session, "rev-parse", "--show-toplevel").trimEnd());
  const asGiven = resolve(input.cwd, target);
  const real = relative(root, realPath(asGiven));
  if (real === ".." || real.startsWith(`..${sep}`) || isAbsolute(real)) {
    refuse(`${target} is outside this story's worktree (HR-15.1). Keep every file inside it.`);
  }

  // Both the name used and the file it leads to, so a link can't hide either.
  const named = relative(root, join(realPath(dirname(asGiven)), basename(asGiven)));
  const { harness } = readAllowance(session, story);
  for (const path of new Set([real, named])) {
    const reason = refusal(path.split(sep).join("/"), harness);
    if (reason === null) continue;
    refuse(
      reason.startsWith("specs")
        ? `${path}: ${reason}. If the spec is wrong or incomplete, hand off needsOwner and say why.`
        : `${path} is ${reason}. Leave it as it is. If ${story} should have allowed it, hand off needsOwner.`,
    );
  }
}
