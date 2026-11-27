// Lint self-test fixture: I/O imports in a pure package must be rejected (ST-4, ST-6).
import { readFileSync } from "node:fs";
import { Pool } from "pg";
export const io = [readFileSync, Pool];
