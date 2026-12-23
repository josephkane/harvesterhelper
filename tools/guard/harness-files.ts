// Which files are harness files (HR-15.3, HR-25). The push check (HR-20.1) and the edit
// guard (HR-23) both ask here, so there is one list to keep in step with the spec.
//
// Names match at any depth, because the tools that read them look in every folder: a nested
// .oxlintrc.json turns off the root's rules for its folder. Case is ignored, because the
// owner's Mac has a file system that does.

/** Folders that are part of the harness wherever they are. */
const FOLDERS = new Set([".claude", ".codex", ".agents"]);

/** Folders that are part of the harness only at the repository's root. */
const ROOT_FOLDERS = new Set([".github", "tools"]);

const NAMES = [
  // What agents read
  /^(agents|claude)(\..+)?\.md$/,
  /^\.mcp\.json$/,
  // Lint, format, types and tests
  /^\.oxlintrc\.jsonc?$/,
  /^oxlint\.config\..+$/,
  /^\.eslintignore$/,
  /^\.prettierrc(\..+)?$/,
  /^prettier\.config\..+$/,
  /^\.prettierignore$/,
  /^\.editorconfig$/,
  /^tsconfig.*\.json$/,
  /^vitest\.config\..+$/,
  // Installing and running
  /^pnpm-workspace\.yaml$/,
  /^\.pnpmfile\..+$/,
  /^\.npmrc$/,
  /^\.nvmrc$/,
  /^(docker-)?compose(\..+)?\.ya?ml$/,
  // Git: .gitignore also decides what Oxlint and Prettier skip
  /^\.gitignore$/,
  /^\.gitattributes$/,
];

/** `path` is relative to the repository's root, with forward slashes. */
export function isHarnessFile(path: string): boolean {
  const parts = path.toLowerCase().split("/");
  const name = parts.at(-1) ?? "";
  if (ROOT_FOLDERS.has(parts[0] ?? "")) return true;
  if (parts.some((part) => FOLDERS.has(part))) return true;
  // Every package has a package.json of its own; only the root's defines the checks.
  if (parts.length === 1 && name === "package.json") return true;
  return NAMES.some((pattern) => pattern.test(name));
}

/** Specs are read-only on a story branch, whatever the story says (HR-15.2). */
export function isSpec(path: string): boolean {
  return path.toLowerCase().split("/")[0] === "specs";
}
