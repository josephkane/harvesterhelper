// Lint self-test: proves the project's lint rules (ST-4, ST-5, ST-6) still fire.
//
// Oxlint runs on fixtures/, files written to break each rule, and the result
// is compared with expected.json. If someone (human or agent) weakens or
// removes a rule in .oxlintrc.json, the normal lint run would quietly pass;
// this check fails instead. Runs directly on Node 26 (type stripping), no build.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

type Expectation = { file: string; rule: string; count?: number };
type Expected = { mustReport: Expectation[]; mustBeClean: Expectation[] };
type Diagnostic = { code: string; filename: string };

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const fixtures = join(here, "fixtures");
const expected = JSON.parse(readFileSync(join(here, "expected.json"), "utf8")) as Expected;

const result = spawnSync(
  join(root, "node_modules", ".bin", "oxlint"),
  ["--format", "json", relative(root, fixtures)],
  {
    cwd: root,
    encoding: "utf8",
  },
);
if (result.error) throw result.error;

const diagnostics = (JSON.parse(result.stdout) as { diagnostics: Diagnostic[] }).diagnostics;
const count = (file: string, rule: string) =>
  diagnostics.filter(
    (d) => relative(fixtures, join(root, d.filename)) === file && d.code.endsWith(`(${rule})`),
  ).length;

const failures: string[] = [];
for (const { file, rule, count: want = 1 } of expected.mustReport) {
  const got = count(file, rule);
  if (got !== want) failures.push(`${file}: expected ${want} × ${rule}, got ${got}`);
}
for (const { file, rule } of expected.mustBeClean) {
  const got = count(file, rule);
  if (got !== 0) failures.push(`${file}: expected no ${rule}, got ${got}`);
}

if (failures.length > 0) {
  console.error("Lint self-test failed: a project lint rule no longer fires as specified.");
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(
  `Lint self-test passed (${expected.mustReport.length + expected.mustBeClean.length} expectations).`,
);
