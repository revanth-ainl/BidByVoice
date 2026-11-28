// Live voice-to-voice (BBV-73–76): the session secret never carries the key, the model's only way to act is
// our tool, and Live is offered only when every chosen language is one it handles.
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as sessionPost } from "@/app/api/realtime/session/route";
import { DEFAULT_PREFS, type KeyStatus, liveReady } from "@/speech/resolve";
import { geminiSetup, instructions } from "@/speech/server/providers/realtime";

const req = (body: unknown) =>
	new NextRequest(new URL("/api/realtime/session", "http://localhost:3000"), {
		method: "POST",
		body: JSON.stringify(body),
	} as ConstructorParameters<typeof NextRequest>[1]);

describe("Live session (BBV-74, 75)", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		delete process.env.OPENAI_API_KEY;
	});

	it("returns a short-lived secret, never the key; the only tool is BidByVoice's", async () => {
		process.env.OPENAI_API_KEY = "sk-real-openai-key-123456";
		const fetchMock = vi.fn(async () =>
			Response.json({ value: "ek_short_lived", expires_at: 1900000000 }),
		);
		vi.stubGlobal("fetch", fetchMock);
		const res = await sessionPost(
			req({ provider: "openai", languages: ["hi", "en"] }),
		);
		const text = await res.text();
		expect(text).not.toContain("sk-real-openai-key");
		const d = JSON.parse(text);
		expect(d.secret).toBe("ek_short_lived");
		expect(d.callUrl).toMatch(
			/^https:\/\/api\.openai\.com\/v1\/realtime\/calls\?model=/,
		);
		const [url, init] = fetchMock.mock.calls[0] as unknown as [
			string,
			RequestInit,
		];
		expect(url).toBe("https://api.openai.com/v1/realtime/client_secrets");
		const body = JSON.parse(String(init.body));
		expect(body.session.tools.map((t: { name: string }) => t.name)).toEqual([
			"bidbyvoice",
		]);
		expect(body.session.instructions).toMatch(/word for word/);
		expect(body.expires_after.seconds).toBeLessThanOrEqual(600);
	});

	it("refuses a language Live doesn't handle, and needs a key", async () => {
		process.env.OPENAI_API_KEY = "sk-real-openai-key-123456";
		vi.stubGlobal("fetch", vi.fn());
		const te = await sessionPost(
			req({ provider: "openai", languages: ["te", "en"] }),
		);
		expect(await te.json()).toEqual({ error: "unsupported_language" });
		delete process.env.OPENAI_API_KEY;
		const none = await sessionPost(
			req({ provider: "openai", languages: ["en"] }),
		);
		expect(await none.json()).toEqual({ error: "not_configured" });
	});

	it("the instructions forbid acting alone and inventing facts", () => {
		const t = instructions(["hi"]);
		expect(t).toMatch(/never decide/i);
		expect(t).toMatch(/Never invent/);
		expect(t).toMatch(/submit a bid/);
	});
});

describe("when Live can be used (BBV-76)", () => {
	const openai: KeyStatus = {
		openai: { set: true, tail: "3456", source: "typed" },
	};
	const on = { ...DEFAULT_PREFS, live: true };

	it("needs a key, the choice, and languages it handles", () => {
		expect(liveReady(on, {}, ["hi", "en"]).provider).toBeNull();
		expect(liveReady(DEFAULT_PREFS, openai, ["hi", "en"]).provider).toBeNull();
		expect(liveReady(on, openai, ["te", "en"]).provider).toBeNull();
		expect(liveReady(on, openai, ["te", "en"]).reason).toMatch(/Google Gemini/);
		expect(liveReady(on, openai, ["hi", "en"]).provider).toBe("openai");
		expect(liveReady(on, openai, ["en"]).provider).toBe("openai");
	});
});

describe("Live with Google Gemini (BBV-74)", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		delete process.env.GEMINI_API_KEY;
	});

	it("mints a single-use token that locks our setup; the key only goes in the server's request", async () => {
		process.env.GEMINI_API_KEY = "gemini-real-key-123456";
		const fetchMock = vi.fn(async () =>
			Response.json({ name: "auth_tokens/abc123" }),
		);
		vi.stubGlobal("fetch", fetchMock);
		const res = await sessionPost(
			req({ provider: "gemini", languages: ["te", "en"] }),
		);
		const text = await res.text();
		expect(text).not.toContain("gemini-real-key");
		const d = JSON.parse(text);
		expect(d.wsUrl).toMatch(
			/^wss:\/\/generativelanguage\.googleapis\.com\/ws\//,
		);
		expect(d.wsUrl).toContain("BidiGenerateContentConstrained");
		expect(d.wsUrl).toContain("access_token=auth_tokens%2Fabc123");
		const [url, init] = fetchMock.mock.calls[0] as unknown as [
			string,
			RequestInit,
		];
		expect(url).toBe(
			"https://generativelanguage.googleapis.com/v1alpha/auth_tokens",
		);
		expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe(
			"gemini-real-key-123456",
		);
		const body = JSON.parse(String(init.body));
		expect(body.uses).toBe(1);
		const tools = body.bidiGenerateContentSetup.tools[0].functionDeclarations;
		expect(tools.map((t: { name: string }) => t.name)).toEqual(["bidbyvoice"]);
	});

	it("the setup speaks audio, hears words both ways, and follows our instructions", () => {
		const s = geminiSetup(["kn"]);
		expect(s.generationConfig.responseModalities).toEqual(["AUDIO"]);
		expect(s.inputAudioTranscription).toEqual({});
		expect(s.systemInstruction.parts[0].text).toMatch(/word for word/);
		expect(s.systemInstruction.parts[0].text).toMatch(/Kannada/);
	});

	it("Live picks Gemini for Telugu, and OpenAI first for Hindi and English when both keys are set", () => {
		const gemini: KeyStatus = {
			gemini: { set: true, tail: "3456", source: "server" },
		};
		const both: KeyStatus = {
			...gemini,
			openai: { set: true, tail: "9999", source: "typed" },
		};
		const on = { ...DEFAULT_PREFS, live: true };
		expect(liveReady(on, gemini, ["te", "en"]).provider).toBe("gemini");
		expect(liveReady(on, both, ["hi", "en"]).provider).toBe("openai");
		expect(liveReady(on, both, ["kn"]).provider).toBe("gemini");
	});
});
