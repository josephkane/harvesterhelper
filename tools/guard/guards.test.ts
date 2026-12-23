// The guards, run as they run for real: real git, a local remote, and a story's branch in a
// worktree. Only `pnpm` is a stand-in, so that `pnpm check` isn't run inside itself. Each guard
// is tested both ways: a guard that refuses everything is as broken as one that refuses nothing.
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";

const here = import.meta.dirname;
const temp = realpathSync(mkdtempSync(join(tmpdir(), "guards-")));
const origin = join(temp, "origin.git");
const main = join(temp, "main");
const bin = join(temp, "bin");

// Nothing of the owner's git setup, and nothing git set for a hook these tests run under.
const env: NodeJS.ProcessEnv = { ...process.env };
for (const name of Object.keys(env)) if (name.startsWith("GIT_")) delete env[name];
env["GIT_CONFIG_GLOBAL"] = join(temp, "gitconfig");
env["GIT_CONFIG_NOSYSTEM"] = "1";
env["PATH"] = [bin, dirname(process.execPath), env["PATH"]].join(delimiter);

type Result = { code: number | null; output: string };
type Options = { env?: NodeJS.ProcessEnv; input?: string };

function run(cwd: string, command: string, args: string[], options: Options = {}): Result {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    env: { ...env, ...options.env },
    input: options.input ?? "",
  });
  if (result.error) throw result.error;
  return { code: result.status, output: result.stdout + result.stderr };
}

function git(cwd: string, ...args: string[]): string {
  const { code, output } = run(cwd, "git", args);
  if (code !== 0) throw new Error(`git ${args.join(" ")}: ${output}`);
  return output.trimEnd();
}

function write(cwd: string, path: string, text: string): void {
  mkdirSync(dirname(join(cwd, path)), { recursive: true });
  writeFileSync(join(cwd, path), text);
}

function commit(cwd: string, files: Record<string, string>): void {
  for (const [path, text] of Object.entries(files)) write(cwd, path, text);
  git(cwd, "add", "-A");
  git(cwd, "commit", "-qm", "change");
}

/** Puts a commit on origin's main, as a merged pull request would. */
function mergeToMain(files: Record<string, string>): void {
  commit(main, files);
  git(main, "push", "-q", "--no-verify", "origin", "main");
}

let count = 0;
/** A new branch in a new worktree, started from origin/main as the runbook starts one (HR-3.2). */
function worktree(branch: string): string {
  const path = join(temp, `wt-${++count}`);
  git(main, "worktree", "add", "-q", "--no-track", "-B", branch, path, "origin/main");
  return path;
}

function allow(story: string, text: string): void {
  write(join(main, ".git"), `loop/${story}/allow.json`, text);
}

const push = (cwd: string, options?: Options) =>
  run(cwd, "git", ["push", "origin", "HEAD"], options);
const isPushed = (branch: string) =>
  git(main, "ls-remote", "origin", `refs/heads/${branch}`) !== "";

beforeAll(() => {
  writeFileSync(
    join(temp, "gitconfig"),
    "[user]\nname = Test\nemail = test@example.com\n[init]\ndefaultBranch = main\n",
  );
  mkdirSync(bin);
  // Says that it ran, then does what the test asks for.
  writeFileSync(join(bin, "pnpm"), '#!/bin/sh\necho "ran: pnpm $*"\neval "$FAKE_PNPM"\n');
  chmodSync(join(bin, "pnpm"), 0o755);

  git(temp, "init", "-q", "--bare", origin);
  git(temp, "init", "-q", main);
  git(main, "remote", "add", "origin", origin);
  cpSync(here, join(main, "tools/guard"), { recursive: true });
  mergeToMain({
    ".nvmrc": `${process.versions.node}\n`,
    ".prettierignore": "pnpm-lock.yaml\n",
    "pnpm-lock.yaml": "importers: {}\n",
    "specs/date-engine.md": "# Date engine\n",
    "README.md": "# Test\n",
  });
  const installed = run(main, process.execPath, [join(main, "tools/guard/install-hooks.ts")]);
  if (installed.code !== 0) throw new Error(installed.output);
}, 60_000);

afterAll(() => rmSync(temp, { recursive: true, force: true }));

beforeEach(() => rmSync(join(main, ".git/loop"), { recursive: true, force: true }));

describe("pnpm hooks:install (HR-22)", () => {
  test("sets an absolute path inside the shared .git folder, for every worktree", () => {
    const expected = join(main, ".git/harness-hooks");
    expect(git(main, "config", "core.hooksPath")).toBe(expected);
    expect(git(worktree("sc-1/install"), "config", "core.hooksPath")).toBe(expected);
  });

  test("installs main's launcher, not the copy that's checked out", () => {
    const wt = worktree("sc-1/own-launcher");
    write(wt, "tools/guard/pre-push.sh", "#!/bin/sh\nexit 0\n");
    const { code } = run(wt, process.execPath, [join(wt, "tools/guard/install-hooks.ts")]);
    expect(code).toBe(0);
    expect(readFileSync(join(main, ".git/harness-hooks/pre-push"), "utf8")).toBe(
      readFileSync(join(here, "pre-push.sh"), "utf8"),
    );
  });
});

describe("push check: the file list (HR-20.1)", { timeout: 30_000 }, () => {
  test("lets a story change its own files and the harness file it's allowed", () => {
    allow("sc-1", '{"harness": ["packages/a/tsconfig.json"]}');
    const wt = worktree("sc-1/allowed");
    commit(wt, { "packages/a/tsconfig.json": "{}\n", "packages/a/src/index.ts": "export {};\n" });
    const { code, output } = push(wt);
    expect(output).toContain("Push check: files OK. sc-1 changed 2");
    expect(output).toContain("ran: pnpm check");
    expect(output).toContain("Push check: `pnpm check` passed.");
    expect(output).not.toMatch(/REFUSED|STOPPED|WARNING/);
    expect(code).toBe(0);
    expect(isPushed("sc-1/allowed")).toBe(true);
  });

  test("refuses a spec, even one the allowance lists, before `pnpm check` runs", () => {
    allow("sc-1", '{"harness": ["specs/date-engine.md"]}');
    const wt = worktree("sc-1/spec");
    commit(wt, { "specs/date-engine.md": "# Changed\n" });
    const { code, output } = push(wt);
    expect(output).toContain("Push check: REFUSED (HR-20.1). Story sc-1 may not change");
    expect(output).toContain("specs/date-engine.md: specs are read-only on a story branch");
    expect(output).not.toContain("ran: pnpm");
    expect(code).not.toBe(0);
    expect(isPushed("sc-1/spec")).toBe(false);
  });

  test("refuses a spec moved out of specs/", () => {
    const wt = worktree("sc-1/moved");
    git(wt, "mv", "specs/date-engine.md", "notes.md");
    git(wt, "commit", "-qm", "move");
    expect(push(wt).output).toContain("specs/date-engine.md: specs are read-only");
  });

  test("refuses a harness file the story doesn't list, and only that one", () => {
    allow("sc-1", '{"harness": ["packages/a/tsconfig.json"]}');
    const wt = worktree("sc-1/unlisted");
    commit(wt, { "packages/a/tsconfig.json": "{}\n", ".prettierignore": "*\n" });
    const { code, output } = push(wt);
    expect(output).toContain(".prettierignore: a harness file the story doesn't list (HR-15.3)");
    expect(output).not.toContain("packages/a/tsconfig.json:");
    expect(output).not.toContain("there is no allowance file");
    expect(code).not.toBe(0);
  });

  test("with no allowance, refuses every harness file and tells the owner why", () => {
    const wt = worktree("sc-1/no-allowance");
    commit(wt, { "packages/a/tsconfig.json": "{}\n" });
    const { output } = push(wt);
    expect(output).toContain("packages/a/tsconfig.json: a harness file the story doesn't list");
    expect(output).toContain(`no allowance file at ${join(main, ".git/loop/sc-1/allow.json")}`);
  });

  test("its restore command undoes the refused changes, new files included", () => {
    const wt = worktree("sc-1/restore");
    commit(wt, { "specs/date-engine.md": "# Changed\n", "packages/it's a/.npmrc": "x\n" });
    const command = /^ {2}(git restore .*)$/m.exec(push(wt).output)?.[1] ?? "";
    expect(run(wt, "sh", ["-c", command])).toEqual({ code: 0, output: "" });
    git(wt, "commit", "-qm", "undo");
    expect(push(wt).code).toBe(0);
  });

  test("doesn't count a spec change merged in from main (HR-4.1)", () => {
    const wt = worktree("sc-1/merged-main");
    commit(wt, { "packages/a/src/index.ts": "export {};\n" });
    mergeToMain({ "specs/date-engine.md": "# Date engine, corrected\n" });
    git(wt, "fetch", "-q", "origin");
    git(wt, "merge", "-q", "--no-edit", "origin/main");
    expect(push(wt).code).toBe(0);
  });

  test("lets the owner's branches change anything, and still runs `pnpm check`", () => {
    const wt = worktree("specs/correction");
    commit(wt, { "specs/date-engine.md": "# Owner's\n", ".prettierignore": "*.md\n" });
    const { code, output } = push(wt);
    expect(output).toContain("specs/correction isn't a story branch");
    expect(output).toContain("ran: pnpm check");
    expect(code).toBe(0);
  });

  test("runs main's copy of the check, not the branch's (HR-22)", () => {
    const wt = worktree("sc-1/own-check");
    commit(wt, { "tools/guard/check-push.ts": "process.exit(0);\n" });
    expect(push(wt).output).toContain("tools/guard/check-push.ts: a harness file");
  });
});

describe("push check: `pnpm check` (HR-20.2)", { timeout: 30_000 }, () => {
  test("refuses the push when it fails", () => {
    const wt = worktree("sc-1/red");
    commit(wt, { "packages/a/src/index.ts": "export {};\n" });
    const { code, output } = push(wt, { env: { FAKE_PNPM: "exit 1" } });
    expect(output).toContain("Push check: REFUSED (HR-20.2). `pnpm check` failed");
    expect(code).not.toBe(0);
    expect(isPushed("sc-1/red")).toBe(false);
  });

  test("refuses the push when it had to update the lockfile (HR-9.6)", () => {
    const wt = worktree("sc-1/lockfile");
    commit(wt, { "packages/a/src/index.ts": "export {};\n" });
    const { code, output } = push(wt, { env: { FAKE_PNPM: "echo new >> pnpm-lock.yaml" } });
    expect(output).toContain("`pnpm check` had to update pnpm-lock.yaml");
    expect(code).not.toBe(0);
  });

  test("runs it without the variables git sets for a hook", () => {
    const wt = worktree("sc-1/git-dir");
    commit(wt, { "packages/a/src/index.ts": "export {};\n" });
    // What a test that makes a repository in a temporary folder does.
    const { code } = push(wt, {
      env: {
        SCRATCH: join(temp, "scratch"),
        FAKE_PNPM: 'mkdir -p "$SCRATCH" && cd "$SCRATCH" && git init -q . && ls -d .git',
      },
    });
    expect(code).toBe(0);
    expect(git(main, "config", "core.bare")).toBe("false");
  });
});

describe("push check: stops without judging", { timeout: 30_000 }, () => {
  const stops = (result: Result, why: string) => {
    expect(result.output).toContain("Push check: STOPPED, not a refusal.");
    expect(result.output).toContain(why);
    expect(result.output).not.toContain("REFUSED");
    expect(result.output).not.toContain("ran: pnpm");
    expect(result.code).not.toBe(0);
  };

  test("when origin/main can't be fetched", () => {
    const wt = worktree("sc-1/offline");
    commit(wt, { "a.txt": "a\n" });
    git(main, "config", "remote.origin.url", join(temp, "gone.git"));
    git(main, "config", "remote.origin.pushurl", origin);
    try {
      stops(push(wt), "Couldn't fetch origin/main.");
    } finally {
      git(main, "config", "remote.origin.url", origin);
      git(main, "config", "--unset", "remote.origin.pushurl");
    }
  });

  test("when a story branch has uncommitted files, which `pnpm check` would see", () => {
    const wt = worktree("sc-1/dirty");
    commit(wt, { "a.txt": "a\n" });
    write(wt, "forgotten.ts", "export {};\n");
    stops(push(wt), "?? forgotten.ts");
  });

  test("but not when the owner's branch has", () => {
    const wt = worktree("chore/dirty");
    commit(wt, { "a.txt": "a\n" });
    write(wt, "notes.txt", "mine\n");
    expect(push(wt).code).toBe(0);
  });

  test("when the pushed commit isn't checked out here", () => {
    commit(worktree("sc-1/elsewhere"), { "a.txt": "a\n" });
    stops(run(main, "git", ["push", "origin", "sc-1/elsewhere"]), "isn't the one checked out here");
  });

  test.each(["not json", "[]", '{"harness": "tsconfig.json"}'])(
    "when the allowance is %s",
    (text) => {
      allow("sc-1", text);
      const wt = worktree(`sc-1/bad-allowance-${count}`);
      commit(wt, { "a.txt": "a\n" });
      stops(push(wt), "Can't read sc-1's allowance (HR-21)");
    },
  );

  test("when Node is missing or another version", () => {
    const wt = worktree("sc-1/node");
    commit(wt, { "a.txt": "a\n" });
    const old = join(temp, "old-node");
    mkdirSync(old);
    writeFileSync(join(old, "node"), '#!/bin/sh\necho "v22.24.0"\n');
    chmodSync(join(old, "node"), 0o755);
    const major = process.versions.node.split(".")[0];
    const wrong = { env: { PATH: [old, env["PATH"]].join(delimiter) } };
    stops(push(wt, wrong), `Node ${major} is needed (.nvmrc), and this shell has: v22.24.0`);
    writeFileSync(join(old, "node"), "#!/bin/sh\nexit 127\n");
    stops(push(wt, wrong), "this shell has: none");
  });
});

describe("push check: the rest", { timeout: 30_000 }, () => {
  test("says nothing when a branch is only deleted (HR-20)", () => {
    const wt = worktree("sc-1/delete");
    commit(wt, { "a.txt": "a\n" });
    git(wt, "push", "-q", "--no-verify", "origin", "HEAD");
    const { code, output } = run(main, "git", ["push", "origin", "--delete", "sc-1/delete"]);
    expect(output).not.toContain("Push check");
    expect(output).not.toContain("ran: pnpm");
    expect(code).toBe(0);
    expect(isPushed("sc-1/delete")).toBe(false);
  });

  test("warns when the installed hook differs from main's, and goes on", () => {
    const hook = join(main, ".git/harness-hooks/pre-push");
    const installed = readFileSync(hook, "utf8");
    writeFileSync(hook, `${installed}# older\n`);
    try {
      const wt = worktree("sc-1/old-hook");
      commit(wt, { "a.txt": "a\n" });
      const { code, output } = push(wt);
      expect(output).toContain("Push check: WARNING, for the owner. The installed hook differs");
      expect(code).toBe(0);
    } finally {
      writeFileSync(hook, installed);
    }
  });

  test("the guards import only Node's built-ins and each other, since main's copy runs alone", () => {
    for (const file of readdirSync(here).filter((name) => /(?<!\.test)\.ts$/.test(name))) {
      const imports = readFileSync(join(here, file), "utf8").matchAll(/ from "([^"]+)"/g);
      for (const [, from] of imports) expect(from, file).toMatch(/^(node:|\.\/[\w-]+\.ts$)/);
    }
  });
});

describe("edit guard (HR-23)", { timeout: 30_000 }, () => {
  /** Runs the hook as Claude Code does. Null when it leaves the edit alone. */
  function edit(session: string, path: string, field = "file_path"): string | null {
    const input = { cwd: session, tool_input: { [field]: path } };
    const result = spawnSync(process.execPath, [join(here, "edit-hook.ts")], {
      cwd: session,
      encoding: "utf8",
      env: { ...env, CLAUDE_PROJECT_DIR: session },
      input: JSON.stringify(input),
    });
    if (result.status !== 0) return `failed: ${result.stderr}`;
    if (result.stdout === "") return null;
    const { hookSpecificOutput: decision } = JSON.parse(result.stdout) as {
      hookSpecificOutput: { permissionDecision: string; permissionDecisionReason: string };
    };
    expect(decision.permissionDecision).toBe("deny");
    return decision.permissionDecisionReason;
  }

  test("on a story branch, leaves the story's files and its allowed harness files alone", () => {
    allow("sc-2", '{"harness": ["packages/a/tsconfig.json"]}');
    const wt = worktree("sc-2/edit");
    expect(edit(wt, join(wt, "packages/a/src/index.ts"))).toBeNull();
    expect(edit(wt, join(wt, "packages/a/tsconfig.json"))).toBeNull();
    expect(edit(wt, join(wt, "packages/a/package.json"))).toBeNull();
    expect(edit(wt, join(wt, "README.md"))).toBeNull();
  });

  test("refuses a spec and an unlisted harness file, saying what to do instead", () => {
    const wt = worktree("sc-2/refuse");
    expect(edit(wt, join(wt, "specs/date-engine.md"))).toBe(
      "specs/date-engine.md: specs are read-only on a story branch (HR-15.2). If the spec is wrong or incomplete, hand off needsOwner and say why.",
    );
    expect(edit(wt, join(wt, ".prettierignore"))).toBe(
      ".prettierignore is a harness file the story doesn't list (HR-15.3). Leave it as it is. If sc-2 should have allowed it, hand off needsOwner.",
    );
    expect(edit(wt, join(wt, "tools/a.ipynb"), "notebook_path")).toContain("tools/a.ipynb");
  });

  test("refuses a file outside the worktree, the allowance included", () => {
    allow("sc-2", '{"harness": []}');
    const wt = worktree("sc-2/outside");
    const outside = "is outside this story's worktree (HR-15.1)";
    expect(edit(wt, join(main, ".git/loop/sc-2/allow.json"))).toContain(outside);
    expect(edit(wt, join(main, "README.md"))).toContain(outside);
    expect(edit(wt, join(wt, "../new/file.ts"))).toContain(outside);
    // A folder whose name only starts like "..", which is inside.
    expect(edit(wt, join(wt, "..notes/file.ts"))).toBeNull();
  });

  test("follows links to where they lead", () => {
    const wt = worktree("sc-2/links");
    mkdirSync(join(wt, "packages"));
    symlinkSync("../specs", join(wt, "packages/docs"));
    symlinkSync(main, join(wt, "packages/main"));
    expect(edit(wt, join(wt, "packages/docs/date-engine.md"))).toContain("specs are read-only");
    expect(edit(wt, join(wt, "packages/main/README.md"))).toContain(
      "outside this story's worktree",
    );
  });

  test("leaves the owner's sessions alone, a detached checkout included", () => {
    const wt = worktree("specs/owner-edit");
    for (const session of [main, wt]) {
      expect(edit(session, join(session, "specs/date-engine.md"))).toBeNull();
      expect(edit(session, join(session, ".prettierignore"))).toBeNull();
    }
    expect(edit(main, join(wt, "tools/guard/story.ts"))).toBeNull();
    git(wt, "switch", "-q", "--detach");
    expect(edit(wt, join(wt, "specs/date-engine.md"))).toBeNull();
  });

  test("fails, which .claude/settings.json turns into a refusal, when it can't read the allowance", () => {
    allow("sc-2", "not json");
    const wt = worktree("sc-2/unreadable");
    expect(edit(wt, join(wt, "README.md"))).toMatch(/^failed: /);
  });
});

describe("CI's guard (HR-24)", { timeout: 30_000 }, () => {
  const runCi = (branch: string, wt: string) =>
    run(wt, process.execPath, [join(here, "check-specs.ts")], {
      env: { HEAD_REF: branch, BASE_REF: "main" },
    });

  /** Checks the commit GitHub checks out for a pull request: the branch merged into main. */
  function ci(branch: string, wt: string): Result {
    git(wt, "switch", "-q", "--detach", "origin/main");
    git(wt, "merge", "-q", "--no-ff", "--no-edit", branch);
    return runCi(branch, wt);
  }

  test("fails a story branch that changes a spec, naming the file", () => {
    const wt = worktree("sc-3/spec");
    commit(wt, { "specs/date-engine.md": "# From the story\n" });
    mergeToMain({ "README.md": "# Main moved on\n" });
    git(wt, "fetch", "-q", "origin");
    const { code, output } = ci("sc-3/spec", wt);
    expect(output).toContain("specs/date-engine.md");
    expect(code).toBe(1);
  });

  test("passes a story branch that only has main's spec changes", () => {
    const wt = worktree("sc-3/clean");
    commit(wt, { "a.txt": "a\n" });
    mergeToMain({ "specs/date-engine.md": "# From a spec PR\n" });
    git(wt, "fetch", "-q", "origin");
    git(wt, "merge", "-q", "--no-edit", "origin/main");
    const passes = { code: 0, output: "No specs changed on story branch sc-3/clean.\n" };
    expect(ci("sc-3/clean", wt)).toEqual(passes);
    // And when main moves on before CI runs, after GitHub made the merge commit.
    mergeToMain({ "specs/date-engine.md": "# From a later spec PR\n" });
    git(wt, "fetch", "-q", "origin");
    expect(runCi("sc-3/clean", wt)).toEqual(passes);
  });

  test("passes a spec PR, and a push to main, which has no pull request", () => {
    const wt = worktree("specs/pr");
    commit(wt, { "specs/date-engine.md": "# Spec PR\n" });
    expect(ci("specs/pr", wt).code).toBe(0);
    const pushed = { HEAD_REF: "", BASE_REF: "" };
    expect(run(main, process.execPath, [join(here, "check-specs.ts")], { env: pushed }).code).toBe(
      0,
    );
  });
});
