// Live words (BBV-68): the short-lived stream token never carries the real key, and audio frames become
// 16 kHz PCM for streaming.
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as streamPost } from "@/app/api/speech/stream/route";
import { pcm16 } from "@/speech/recorder";

const req = (body: unknown) =>
	new NextRequest(new URL("/api/speech/stream", "http://localhost:3000"), {
		method: "POST",
		body: JSON.stringify(body),
	} as ConstructorParameters<typeof NextRequest>[1]);

describe("stream token (BBV-68)", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		delete process.env.DEEPGRAM_API_KEY;
	});

	it("returns a socket address and a short-lived token, never the key", async () => {
		process.env.DEEPGRAM_API_KEY = "dg-secret-key-123456";
		const fetchMock = vi.fn(async () =>
			Response.json({ access_token: "short-lived-token", expires_in: 30 }),
		);
		vi.stubGlobal("fetch", fetchMock);
		const res = await streamPost(req({ provider: "deepgram", language: "hi" }));
		const text = await res.text();
		expect(text).not.toContain("dg-secret-key");
		const d = JSON.parse(text);
		expect(d.url).toMatch(/^wss:\/\/api\.deepgram\.com\/v1\/listen\?/);
		expect(d.url).toContain("language=hi");
		expect(d.url).toContain("encoding=linear16");
		expect(d.protocols).toEqual(["bearer", "short-lived-token"]);
		const [url, init] = fetchMock.mock.calls[0] as unknown as [
			string,
			RequestInit,
		];
		expect(url).toBe("https://api.deepgram.com/v1/auth/grant");
		expect((init.headers as Record<string, string>).Authorization).toBe(
			"Token dg-secret-key-123456",
		);
	});

	it("says 'not configured' without a key, and refuses a language Deepgram doesn't do", async () => {
		const none = await streamPost(
			req({ provider: "deepgram", language: "hi" }),
		);
		expect(await none.json()).toEqual({ error: "not_configured" });
		process.env.DEEPGRAM_API_KEY = "dg-secret-key-123456";
		const te = await streamPost(req({ provider: "deepgram", language: "te" }));
		expect(await te.json()).toEqual({ error: "unsupported_language" });
	});

	it("a bad key comes back as its class", async () => {
		process.env.DEEPGRAM_API_KEY = "dg-secret-key-123456";
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => new Response("nope", { status: 401 })),
		);
		const res = await streamPost(req({ provider: "deepgram", language: "en" }));
		expect(await res.json()).toEqual({ error: "bad_key" });
	});
});

describe("PCM for streaming", () => {
	it("turns a 48 kHz frame into 16 kHz 16-bit samples in range", () => {
		const frame = new Float32Array(480).fill(0.5);
		const out = pcm16(frame, 48000);
		expect(out.length).toBe(160);
		expect(out[0]).toBe(Math.floor(0.5 * 0x7fff));
		expect(pcm16(new Float32Array(48).fill(-2), 48000)[0]).toBe(-0x8000);
	});
});
