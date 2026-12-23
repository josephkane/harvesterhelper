---
name: create-workspace-package
description: Use when a story creates a new app or package under `apps/` or `packages/`.
---

# Create a workspace package

How to set up a new app or package so that `pnpm check` covers it. The rules are in `specs/`; look up an ID there when a step isn't enough. Where this and the story disagree, follow the story (HR-28.4).

## Before you start

The story's Harness changes section has to list the package's `tsconfig.json` (HR-9.7). If it doesn't, stop and hand off `needsOwner`: the guards will refuse the file.

Copy the shape of a package that's already there, if there is one. The examples below are for `packages/date-engine`.

## Steps

1. **`package.json`.** The name is `@harvesterhelper/` and the folder's name (ST-29). It exports the source, because nothing is built (ST-27). The `typecheck` script is exactly this one: `pnpm check` fails without it (ST-26).

   ```json
   {
     "name": "@harvesterhelper/date-engine",
     "private": true,
     "type": "module",
     "exports": "./src/index.ts",
     "scripts": {
       "typecheck": "tsc -p tsconfig.json"
     }
   }
   ```

   Add no `dependencies` by hand. If the story's Dependencies section names any (HR-9.6), add them in step 4. TypeScript, Vitest and the Temporal polyfill come from the root.

2. **`tsconfig.json`.** As the story's Harness changes section says. For a pure package that's this and nothing more: no `types` and no `lib`, so Node and browser APIs don't type-check there (ST-27).

   ```json
   {
     "extends": "../../tsconfig.base.json",
     "include": ["src"]
   }
   ```

3. **`src/index.ts`.** Start it as `export {};`. TypeScript reports an error for a package with no source files.

4. **Record it in the lockfile** (HR-9.6). Run `pnpm install`, or `pnpm add <package>` in the new folder for each package the story names. Then run `git diff pnpm-lock.yaml`. With no dependencies, this is the whole change:

   ```diff
   +  packages/date-engine: {}
   +
   ```

   If there's no change at all, pnpm thinks it's up to date. Run `rm node_modules/.pnpm-workspace-state-v1.json`, then `pnpm install` again. CI doesn't notice a missing entry, so don't skip this look.

5. **Check and commit.** Run `pnpm check`; it passes with the empty package. Commit these files and `pnpm-lock.yaml` on their own, before the tests: this is setup, not implementation, so the tests still come first (HR-3.4).

Then go on with the story. Tests sit beside the code as `src/<name>.test.ts`, where Vitest finds them, and relative imports end in `.ts` (ST-27).

## If a check fails

| It says | Do |
|---|---|
| `no-restricted-globals`, `no-restricted-properties` or `no-restricted-imports` | A pure package or shared package can't use that (ST-4, ST-6). Take the value as a parameter |
| `Cannot find name 'console'`, `'process'` or `'Buffer'` | The same rule, from the types (ST-27). Don't add `types` or `lib` |
| `This syntax is not allowed when 'erasableSyntaxOnly' is enabled` | No enums, namespaces or constructor parameter properties (ST-27). Use an `as const` object and a union type |
| `workspace-packages.test.ts` | The `typecheck` script is missing or different (step 1) |
