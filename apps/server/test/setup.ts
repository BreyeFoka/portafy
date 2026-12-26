import { mock } from "bun:test";

// Next.js provides `server-only` at build time; outside Next it's just a marker.
mock.module("server-only", () => ({}));
