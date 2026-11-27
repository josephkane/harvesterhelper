// Vitest setup for the "temporal-polyfill" project (ST-11).
// Replaces the global Temporal with the polyfill's own implementation, even
// though Node has a native one, so the tests exercise the code path that
// Safari and iOS users run (D-35).
import { Temporal } from "temporal-polyfill/implementation";

Object.defineProperty(globalThis, "Temporal", {
  value: Temporal,
  configurable: true,
  writable: true,
});
Object.defineProperty(globalThis, "__temporalSource", { value: "polyfill", configurable: true });
