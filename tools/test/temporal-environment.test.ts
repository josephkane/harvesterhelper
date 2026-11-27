// Checks the test harness itself (ST-11), not the date engine: each Vitest
// project really runs on the Temporal it claims to, and calendar arithmetic
// agrees between them. The dates come from the date-engine spec's vectors.
import { describe, expect, test } from "vitest";

const source = (globalThis as { __temporalSource?: string }).__temporalSource;
const isNative = /\[native code\]/.test(Function.prototype.toString.call(Temporal.PlainDate));

describe(`Temporal (${source})`, () => {
  test("the project runs on the Temporal it claims to", () => {
    expect(source === "native" || source === "polyfill").toBe(true);
    expect(isNative).toBe(source === "native");
  });

  test.each([
    // DE vector 1: in-ground 2027-04-06, 35 greenhouse days → seed start 2027-03-02
    { from: "2027-04-06", days: -35, expected: "2027-03-02" },
    // DE vector 15: garlic in-ground 2027-10-22 + 260 DTM, across 2028-02-29 → 2028-07-08
    { from: "2027-10-22", days: 260, expected: "2028-07-08" },
  ])("$from + $days days = $expected", ({ from, days, expected }) => {
    expect(Temporal.PlainDate.from(from).add({ days }).toString()).toBe(expected);
  });

  test("a frost date as month-day lands on the season's year", () => {
    expect(Temporal.PlainMonthDay.from("04-20").toPlainDate({ year: 2027 }).toString()).toBe(
      "2027-04-20",
    );
  });
});
