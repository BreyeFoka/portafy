import { describe, expect, it, spyOn } from "bun:test";

import { createErrorResponse, sanitizeError } from "../src/lib/error-sanitizer";

// The sanitizer logs the full error on the server; keep test output quiet.
spyOn(console, "error").mockImplementation(() => {});

describe("sanitizeError", () => {
	it("hides database details", () => {
		const e = new Error('duplicate key value violates unique constraint "users_email_key"');
		const s = sanitizeError(e);
		expect(s.statusCode).toBe(500);
		expect(s.code).toBe("DATABASE_ERROR");
		expect(s.message).not.toContain("users_email_key");
	});

	it("passes validation messages through, minus paths and secrets", () => {
		const e = new Error("Invalid input: token missing in /home/app/src/routers/resume.ts");
		const s = sanitizeError(e);
		expect(s.statusCode).toBe(400);
		expect(s.message).not.toContain("/home/app");
		expect(s.message).not.toMatch(/\btoken\b/);
	});

	it("maps auth, permission and rate-limit errors to 401, 403 and 429", () => {
		expect(sanitizeError(new Error("UNAUTHORIZED")).statusCode).toBe(401);
		expect(sanitizeError(new Error("FORBIDDEN")).statusCode).toBe(403);
		expect(sanitizeError(new Error("Too many requests")).statusCode).toBe(429);
	});

	it("returns a generic message for anything else", () => {
		const s = sanitizeError(new Error("TypeError at line 42 of secret-sauce.ts"));
		expect(s.statusCode).toBe(500);
		expect(s.message).not.toContain("secret-sauce");
	});

	it("handles values that aren't Errors", () => {
		expect(sanitizeError("boom").code).toBe("INTERNAL_ERROR");
	});
});

describe("createErrorResponse", () => {
	it("returns JSON that is never cached and has no stack trace", async () => {
		const res = createErrorResponse(new Error("connection to database failed at 10.0.0.5"));
		expect(res.headers.get("cache-control")).toBe("no-store");
		const text = await res.text();
		expect(text).not.toContain("10.0.0.5");
		expect(text).not.toContain("at ");
	});
});
