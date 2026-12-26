import { describe, expect, it } from "bun:test";
import { NextRequest } from "next/server";

import { REQUEST_LIMITS, validateRequest } from "../src/lib/request-validator";

const req = (url: string, init: { method?: string; headers?: Record<string, string> } = {}) =>
	new NextRequest(new URL(url, "http://localhost:3000"), init);

async function rejected(r: NextRequest, limits = {}) {
	const result = await validateRequest(r, limits);
	expect(result.isValid).toBe(false);
	const body = await result.error!.json();
	return { status: result.error!.status, ...body };
}

describe("validateRequest lets normal traffic through", () => {
	it("accepts an oRPC call", async () => {
		const r = req("/rpc/resume/list", { method: "POST", headers: { "content-type": "application/json", "content-length": "42" } });
		expect((await validateRequest(r, REQUEST_LIMITS.api)).isValid).toBe(true);
	});

	it("accepts an OAuth callback", async () => {
		const r = req("/api/auth/callback/google?state=Zx81kQpLmN0aB&code=4/0AeanS0Yq-abc_DEF");
		expect((await validateRequest(r, REQUEST_LIMITS.auth)).isValid).toBe(true);
	});

	it("accepts a content type with a charset", async () => {
		const r = req("/rpc/resume/create", { method: "POST", headers: { "content-type": "application/json; charset=utf-8" } });
		expect((await validateRequest(r)).isValid).toBe(true);
	});
});

describe("validateRequest rejects bad requests with the right status", () => {
	it("405 for a method that isn't allowed", async () => {
		const r = await rejected(req("/rpc/x", { method: "TRACE" }));
		expect(r.status).toBe(405);
		expect(r.code).toBe("METHOD_NOT_ALLOWED");
	});

	it("414 for a URL over 2048 characters", async () => {
		const r = await rejected(req(`/rpc/x?a=${"b".repeat(900)}&c=${"d".repeat(900)}&e=${"f".repeat(900)}`));
		expect(r.status).toBe(414);
	});

	it("431 for oversized headers", async () => {
		const r = await rejected(req("/rpc/x", { headers: { "x-big": "a".repeat(9000) } }));
		expect(r.status).toBe(431);
	});

	it("415 for an unsupported content type", async () => {
		const r = await rejected(req("/rpc/x", { method: "POST", headers: { "content-type": "application/xml" } }));
		expect(r.status).toBe(415);
	});

	it("413 when the body is over the route's limit", async () => {
		const r = await rejected(
			req("/api/auth/sign-in/email", { method: "POST", headers: { "content-type": "application/json", "content-length": "5000" } }),
			REQUEST_LIMITS.auth,
		);
		expect(r.status).toBe(413);
		expect(r.error).toBe("Request body too large");
	});

	it("400 for a query value that looks like an injection attempt", async () => {
		const r = await rejected(req("/rpc/x?id=1%20UNION%20SELECT%20password"));
		expect(r.status).toBe(400);
		expect(r.code).toBe("INVALID_QUERY");
	});

	it("400 for more than 50 query parameters", async () => {
		const qs = Array.from({ length: 51 }, (_, i) => `p${i}=1`).join("&");
		const r = await rejected(req(`/rpc/x?${qs}`));
		expect(r.status).toBe(400);
	});

	it("never says 500 for a client mistake", async () => {
		const cases = [
			req("/rpc/x", { method: "TRACE" }),
			req("/rpc/x", { method: "POST", headers: { "content-type": "text/csv" } }),
			req("/rpc/x?q=../../etc/passwd"),
		];
		for (const c of cases) {
			const result = await validateRequest(c);
			expect(result.error!.status).toBeLessThan(500);
		}
	});
});
