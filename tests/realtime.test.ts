// Live voice-to-voice (BBV-73–76): the session secret never carries the key, the model's only way to act is
// our tool, and Live is offered only when every chosen language is one it handles.
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as sessionPost } from "@/app/api/realtime/session/route";
import { DEFAULT_PREFS, type KeyStatus, liveReady } from "@/speech/resolve";
import { instructions } from "@/speech/server/providers/realtime";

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
		expect(liveReady(on, openai, ["te", "en"]).reason).toMatch(
			/Hindi and English/,
		);
		expect(liveReady(on, openai, ["hi", "en"]).provider).toBe("openai");
		expect(liveReady(on, openai, ["en"]).provider).toBe("openai");
	});
});
