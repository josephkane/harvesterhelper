// HR-25: the list in harness-files.ts follows HR-15.3.
import { describe, expect, test } from "vitest";
import { isHarnessFile, isSpec } from "./harness-files.ts";
import { storyOf } from "./story.ts";

describe("harness files (HR-15.3)", () => {
  test.each([
    "AGENTS.md",
    "CLAUDE.md",
    ".claude/settings.json",
    ".claude/skills",
    ".codex/config.toml",
    ".agents/skills/create-workspace-package/SKILL.md",
    ".mcp.json",
    ".github/workflows/ci.yml",
    "tools/guard/harness-files.ts",
    "tools/loop/implementer.md",
    ".oxlintrc.json",
    ".prettierrc.json",
    ".prettierignore",
    ".editorconfig",
    "tsconfig.json",
    "tsconfig.base.json",
    "packages/date-engine/tsconfig.json",
    "apps/web/tsconfig.node.json",
    "vitest.config.ts",
    "package.json",
    "pnpm-workspace.yaml",
    ".nvmrc",
    ".npmrc",
    ".pnpmfile.cjs",
    ".pnpmfile.mjs",
    ".gitignore",
    ".gitattributes",
    "docker-compose.yml",
    // Ways round the root's files, each seen to work when D-57 was settled
    "packages/date-engine/.oxlintrc.json",
    "packages/date-engine/oxlint.config.ts",
    "packages/date-engine/.gitignore",
    "packages/date-engine/.prettierrc",
    ".eslintignore",
    // Read by agents in the folder they work in
    "packages/date-engine/AGENTS.md",
    "packages/date-engine/CLAUDE.local.md",
    "packages/date-engine/.claude/settings.json",
    // The same file on the owner's Mac
    "agents.md",
    "Tools/guard/story.ts",
  ])("%s is one", (path) => {
    expect(isHarnessFile(path)).toBe(true);
  });

  test.each([
    "packages/date-engine/src/index.ts",
    "packages/date-engine/src/index.test.ts",
    "packages/date-engine/package.json",
    "apps/api/src/tools/seed.ts",
    "apps/web/vite.config.ts",
    "pnpm-lock.yaml",
    "README.md",
    "specs/harness.md",
    "packages/date-engine/src/claude.ts",
    "packages/date-engine/src/tsconfig.ts",
  ])("%s isn't", (path) => {
    expect(isHarnessFile(path)).toBe(false);
  });
});

test("specs are everything under the root's specs/ (HR-15.2)", () => {
  expect(isSpec("specs/date-engine.md")).toBe(true);
  expect(isSpec("Specs/new.md")).toBe(true);
  expect(isSpec("packages/date-engine/specs/a.md")).toBe(false);
  expect(isSpec("specs.md")).toBe(false);
});

test.each([
  ["sc-12/date-engine-step-chain", "sc-12"],
  ["sc-0/smoke", "sc-0"],
  ["sc-12", null],
  ["sc-12/", null],
  ["sc-x/slug", null],
  ["specs/sc-12/slug", null],
  ["harness/guards", null],
  ["main", null],
  ["", null],
])("the story of branch %j is %j (HR-3.2)", (branch, story) => {
  expect(storyOf(branch)).toBe(story);
});
