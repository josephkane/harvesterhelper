// Vitest setup for the "temporal-native" project (ST-11).
// Node 26 ships Temporal; fail loudly if it's missing rather than testing nothing.
if (typeof globalThis.Temporal === "undefined") {
  throw new Error(
    "ST-11: native Temporal is missing. Run the tests on Node 26 (see .node-version).",
  );
}
Object.defineProperty(globalThis, "__temporalSource", { value: "native", configurable: true });
