import { defineConfig } from "vitest/config";

// ST-11: every test runs twice, once on Node's native Temporal and once with
// globalThis.Temporal replaced by the polyfill the SPA ships to Safari/iOS.
// A difference between the two shows up as a failure in one project only.
const include = ["packages/*/src/**/*.test.ts", "apps/*/src/**/*.test.ts", "tools/**/*.test.ts"];
const exclude = ["**/node_modules/**", "tools/lint-selftest/fixtures/**"];

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "temporal-native",
          include,
          exclude,
          setupFiles: ["tools/test/temporal-native.ts"],
        },
      },
      {
        test: {
          name: "temporal-polyfill",
          include,
          exclude,
          setupFiles: ["tools/test/temporal-polyfill.ts"],
        },
      },
    ],
  },
});
