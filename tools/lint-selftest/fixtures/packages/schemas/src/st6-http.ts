// Lint self-test fixture: a shared package importing the HTTP framework must be rejected (ST-6).
import { Hono } from "hono";
export const app = new Hono();
