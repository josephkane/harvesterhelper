// ST-26: `pnpm -r typecheck` silently skips a package without a `typecheck` script, so a type
// error there would pass `pnpm check`. This makes the missing script itself the failure.
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";

const SCRIPT = "tsc -p tsconfig.json";

function packagesNotTypechecked(root: string): string[] {
  return ["apps", "packages"]
    .filter((folder) => existsSync(join(root, folder)))
    .flatMap((folder) => readdirSync(join(root, folder)).map((name) => `${folder}/${name}`))
    .filter((path) => existsSync(join(root, path, "package.json")))
    .filter((path) => {
      const manifest = JSON.parse(readFileSync(join(root, path, "package.json"), "utf8")) as {
        scripts?: Record<string, string>;
      };
      return manifest.scripts?.["typecheck"] !== SCRIPT;
    });
}

test(`every workspace package has the script "typecheck": "${SCRIPT}"`, () => {
  expect(packagesNotTypechecked(join(import.meta.dirname, "../.."))).toEqual([]);
});

test("the check finds a package whose script is missing or does something else", () => {
  const root = mkdtempSync(join(tmpdir(), "packages-"));
  const add = (path: string, manifest: object) => {
    mkdirSync(join(root, path), { recursive: true });
    writeFileSync(join(root, path, "package.json"), JSON.stringify(manifest));
  };
  add("packages/good", { scripts: { typecheck: SCRIPT } });
  add("packages/missing", {});
  add("apps/faked", { scripts: { typecheck: "true" } });
  mkdirSync(join(root, "packages/not-a-package"));
  expect(packagesNotTypechecked(root)).toEqual(["apps/faked", "packages/missing"]);
  rmSync(root, { recursive: true });
});
