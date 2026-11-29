// Voice providers (BBV-51–55, 61): the catalog, the resolver, keys that never leave the server, error
// classes, the WAV recorder's encoder, and the voice routes called directly.
import { randomBytes } from "node:crypto";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as synthesizePost } from "@/app/api/speech/synthesize/route";
import { POST as transcribePost } from "@/app/api/speech/transcribe/route";
import { POST as keysPost } from "@/app/api/voice/keys/route";
import { GET as statusGet } from "@/app/api/voice/status/route";
import { POST as testPost } from "@/app/api/voice/test/route";
import type { Language } from "@/domain/types";
import { CATALOG, provider, supports } from "@/speech/catalog";
import { classifyHttp, SKIP_MS, shouldFallBack } from "@/speech/errors";
import { wav } from "@/speech/recorder";
import {
	candidates,
	DEFAULT_PREFS,
	type KeyStatus,
	resolve,
} from "@/speech/resolve";
import {
	credsFor,
	KEY_COOKIE,
	keyStatus,
	seal,
	unseal,
} from "@/speech/server/keys";

const LANGS: Language[] = ["hi", "te", "kn", "en"];

describe("the catalog (BBV-51)", () => {
	it("every provider is complete and the browser is free for all four languages", () => {
		for (const p of CATALOG) {
			expect(p.name).toBeTruthy();
			expect(p.listen || p.speak || p.live).toBeTruthy();
			if (p.id !== "browser") expect(p.keyFamily).toBeTruthy();
			for (const v of Object.values(p.speak?.voices ?? {}))
				for (const voice of v ?? []) expect(voice.id).toBeTruthy();
		}
		const b = provider("browser");
		expect(b.keyFamily).toBeNull();
		for (const l of LANGS) {
			expect(supports("browser", "listen", l)).toBe(true);
			expect(supports("browser", "speak", l)).toBe(true);
		}
	});

	it("a provider that speaks a language has at least one voice for it", () => {
		for (const p of CATALOG)
			if (p.id !== "browser")
				for (const l of p.speak?.languages ?? [])
					expect(p.speak?.voices[l]?.length, `${p.id} ${l}`).toBeGreaterThan(0);
	});
});

describe("the resolver (BBV-52)", () => {
	const none: KeyStatus = {};
	const sarvam: KeyStatus = {
		sarvam: { set: true, tail: "abcd", source: "typed" },
	};
	const eleven: KeyStatus = {
		elevenlabs: { set: true, tail: "abcd", source: "server" },
	};
	// Deepgram listens in Hindi and English only: the example of a provider without Telugu or Kannada.
	const deepgram: KeyStatus = {
		deepgram: { set: true, tail: "abcd", source: "server" },
	};

	it("no keys: the browser listens and speaks every language", () => {
		for (const l of LANGS) {
			expect(resolve("listen", l, DEFAULT_PREFS, none).provider).toBe(
				"browser",
			);
			expect(resolve("speak", l, DEFAULT_PREFS, none).provider).toBe("browser");
		}
	});

	it("a key for one provider: used for its languages, the browser for the rest", () => {
		expect(resolve("speak", "te", DEFAULT_PREFS, sarvam).provider).toBe(
			"sarvam",
		);
		expect(resolve("listen", "te", DEFAULT_PREFS, deepgram).provider).toBe(
			"browser",
		);
		expect(resolve("listen", "hi", DEFAULT_PREFS, deepgram).provider).toBe(
			"deepgram",
		);
		// ElevenLabs speaks Telugu too (with Eleven v4).
		expect(resolve("speak", "te", DEFAULT_PREFS, eleven).provider).toBe(
			"elevenlabs",
		);
	});

	it("a chosen provider without the language or without a key falls to the next keyed one or the browser", () => {
		const prefs = { ...DEFAULT_PREFS, listen: { kn: "deepgram" as const } };
		expect(
			resolve("listen", "kn", prefs, { ...deepgram, ...sarvam }).provider,
		).toBe("sarvam");
		expect(resolve("listen", "kn", prefs, deepgram).provider).toBe("browser");
		const noKey = { ...DEFAULT_PREFS, speak: { te: "elevenlabs" as const } };
		expect(resolve("speak", "te", noKey, sarvam).provider).toBe("sarvam");
	});

	it("choosing the browser keeps it even with a key", () => {
		const prefs = { ...DEFAULT_PREFS, listen: { hi: "browser" as const } };
		expect(resolve("listen", "hi", prefs, sarvam).provider).toBe("browser");
	});

	it("a skipped provider is not chosen until its time is up", () => {
		const skipped = () => true;
		expect(
			resolve("speak", "hi", DEFAULT_PREFS, sarvam, skipped).provider,
		).toBe("browser");
	});

	it("Azure needs its region as well as its key", () => {
		const noRegion: KeyStatus = {
			azure: { set: true, tail: "x", source: "typed", region: null },
		};
		const region: KeyStatus = {
			azure: { set: true, tail: "x", source: "typed", region: "centralindia" },
		};
		expect(resolve("speak", "te", DEFAULT_PREFS, noRegion).provider).toBe(
			"browser",
		);
		expect(resolve("speak", "te", DEFAULT_PREFS, region).provider).toBe(
			"azure",
		);
	});

	it("keeps the chosen voice per provider and language, and offers only providers that fit", () => {
		const prefs = { ...DEFAULT_PREFS, voices: { sarvam: { hi: "karun" } } };
		expect(resolve("speak", "hi", prefs, sarvam).voice).toBe("karun");
		expect(resolve("speak", "te", prefs, sarvam).voice).toBe("anushka");
		expect(candidates("speak", "te")).toContain("elevenlabs");
		expect(candidates("listen", "kn")).not.toContain("deepgram");
		expect(candidates("speak", "hi")).not.toContain("fake");
	});
});

describe("keys stay on the server (BBV-53)", () => {
	const secret = randomBytes(32);

	it("a sealed cookie opens only with the same secret and never shows the key", () => {
		const sealed = seal({ sarvam: { key: "sk_live_1234567890" } }, secret);
		expect(sealed).not.toContain("sk_live");
		expect(unseal(sealed, secret).sarvam?.key).toBe("sk_live_1234567890");
		expect(unseal(sealed, randomBytes(32))).toEqual({});
		expect(unseal(`${sealed.slice(0, -2)}xx`, secret)).toEqual({});
	});

	it("typed keys come before server settings; the status shows only the tail", () => {
		const env = {
			SARVAM_API_KEY: "server-key-9999",
			OPENAI_API_KEY: "sk-openai-5555",
		} as unknown as NodeJS.ProcessEnv;
		expect(
			credsFor("sarvam", { sarvam: { key: "typed-key-1111" } }, env)?.key,
		).toBe("typed-key-1111");
		expect(credsFor("sarvam", {}, env)?.source).toBe("server");
		const status = keyStatus({ sarvam: { key: "typed-key-1111" } }, env);
		expect(JSON.stringify(status)).not.toContain("typed-key");
		expect(JSON.stringify(status)).not.toContain("sk-openai");
		expect(status.sarvam).toMatchObject({
			set: true,
			tail: "1111",
			source: "typed",
		});
		expect(status.openai).toMatchObject({
			set: true,
			tail: "5555",
			source: "server",
		});
		expect(status.google?.set).toBe(false);
		expect(status.fake).toBeUndefined();
	});
});

describe("error classes and skip times (BBV-61)", () => {
	it("sorts provider failures", () => {
		expect(classifyHttp(401)).toBe("bad_key");
		expect(classifyHttp(429)).toBe("rate_limited");
		expect(classifyHttp(429, "You exceeded your current quota")).toBe(
			"no_credit",
		);
		expect(classifyHttp(402)).toBe("no_credit");
		expect(classifyHttp(503)).toBe("unreachable");
		expect(classifyHttp(400, "Unsupported language code")).toBe(
			"unsupported_language",
		);
		expect(classifyHttp(400, "voice not found")).toBe("other");
		expect(classifyHttp(400, "invalid audio")).toBe("bad_audio");
	});

	it("unclear audio does not move to another provider; a bad key is left out longest", () => {
		expect(shouldFallBack("bad_audio")).toBe(false);
		expect(shouldFallBack("no_credit")).toBe(true);
		expect(SKIP_MS.bad_key).toBeGreaterThan(SKIP_MS.no_credit);
		expect(SKIP_MS.no_credit).toBeGreaterThan(SKIP_MS.rate_limited);
	});
});

describe("the recorder's WAV (BBV-55)", () => {
	it("resamples to 16 kHz mono 16-bit PCM with a valid header", async () => {
		const tone = new Float32Array(48000).map((_, i) => Math.sin(i / 10) * 0.5);
		const blob = wav([tone], 48000);
		const buf = await blob.arrayBuffer();
		const v = new DataView(buf);
		const tag = (o: number) =>
			String.fromCharCode(...new Uint8Array(buf, o, 4));
		expect(tag(0)).toBe("RIFF");
		expect(tag(8)).toBe("WAVE");
		expect(v.getUint32(24, true)).toBe(16000);
		expect(v.getUint16(22, true)).toBe(1);
		expect(v.getUint32(40, true)).toBe(16000 * 2);
	});
});

describe("the voice routes (BBV-54)", () => {
	beforeEach(() => {
		process.env.VOICE_FAKE = "1";
		process.env.VOICE_KEYS_SECRET =
			"test-secret-that-is-long-enough-for-aes-256";
		delete process.env.FAKE_VOICE_KEY;
	});

	const req = (url: string, init: RequestInit & { cookie?: string } = {}) => {
		const headers = new Headers(init.headers);
		if (init.cookie) headers.set("cookie", `${KEY_COOKIE}=${init.cookie}`);
		const { cookie: _cookie, ...rest } = init;
		return new NextRequest(new URL(url, "http://localhost:3000"), {
			...rest,
			headers,
		} as ConstructorParameters<typeof NextRequest>[1]);
	};

	async function savedCookie(key: string): Promise<string> {
		const res = await keysPost(
			req("/api/voice/keys", {
				method: "POST",
				body: JSON.stringify({ family: "fake", key }),
				headers: { "Content-Type": "application/json" },
			}),
		);
		expect(res.status).toBe(200);
		const body = await res.text();
		expect(body).not.toContain(key);
		const set = res.headers.get("set-cookie") ?? "";
		expect(set).toMatch(/HttpOnly/i);
		expect(set).toMatch(/SameSite=Strict/i);
		return /bbv_voice_keys=([^;]+)/.exec(set)?.[1] ?? "";
	}

	it("status lists keys as set / not set and never returns a key", async () => {
		const cookie = await savedCookie("fake-key-123456");
		const res = await statusGet(req("/api/voice/status", { cookie }));
		const text = await res.text();
		expect(text).not.toContain("fake-key-123456");
		expect(JSON.parse(text).keys.fake).toMatchObject({
			set: true,
			tail: "3456",
		});
	});

	it("rejects a key with spaces and an unknown provider", async () => {
		const bad = await keysPost(
			req("/api/voice/keys", {
				method: "POST",
				body: JSON.stringify({ family: "fake", key: "has a space" }),
			}),
		);
		expect(bad.status).toBe(400);
		const unknown = await keysPost(
			req("/api/voice/keys", {
				method: "POST",
				body: JSON.stringify({ family: "nope", key: "abcdefghij" }),
			}),
		);
		expect(unknown.status).toBe(400);
	});

	it("transcribes with the fake provider, and says 'not configured' without a key", async () => {
		const cookie = await savedCookie("fake-key-123456");
		const form = () => {
			const f = new FormData();
			f.append("audio", new Blob([new Uint8Array(3244)]), "a.wav");
			f.append("provider", "fake");
			f.append("language", "hi");
			f.append("hint", "Naye tender batao");
			return f;
		};
		const ok = await transcribePost(
			req("/api/speech/transcribe", { method: "POST", body: form(), cookie }),
		);
		expect(await ok.json()).toMatchObject({
			text: "Naye tender batao",
			provider: "fake",
		});
		const none = await transcribePost(
			req("/api/speech/transcribe", { method: "POST", body: form() }),
		);
		expect(none.status).toBe(400);
		expect(await none.json()).toEqual({ error: "not_configured" });
	});

	it("synthesizes audio, and reports a provider failure as its class only", async () => {
		const cookie = await savedCookie("fake-key-123456");
		const body = JSON.stringify({
			provider: "fake",
			language: "te",
			text: "నమస్తే",
			voice: "fake-voice",
		});
		const ok = await synthesizePost(
			req("/api/speech/synthesize", { method: "POST", body, cookie }),
		);
		expect(ok.headers.get("content-type")).toBe("audio/wav");
		const failing = await savedCookie("fail:no_credit");
		const bad = await synthesizePost(
			req("/api/speech/synthesize", { method: "POST", body, cookie: failing }),
		);
		expect(bad.status).toBe(502);
		expect(await bad.json()).toEqual({ error: "no_credit" });
	});

	it("the Test button gives a fixed result and a time", async () => {
		const cookie = await savedCookie("fake-key-123456");
		const ok = await testPost(
			req("/api/voice/test", {
				method: "POST",
				body: JSON.stringify({
					provider: "fake",
					kind: "speak",
					language: "kn",
				}),
				cookie,
			}),
		);
		const r = await ok.json();
		expect(r.result).toBe("ok");
		expect(typeof r.ms).toBe("number");
		const none = await testPost(
			req("/api/voice/test", {
				method: "POST",
				body: JSON.stringify({
					provider: "sarvam",
					kind: "listen",
					language: "hi",
				}),
			}),
		);
		expect((await none.json()).result).toBe("not_configured");
	});

	it("the test provider is refused when VOICE_FAKE is off", async () => {
		process.env.VOICE_FAKE = "0";
		const res = await keysPost(
			req("/api/voice/keys", {
				method: "POST",
				body: JSON.stringify({ family: "fake", key: "fake-key-123456" }),
			}),
		);
		expect(res.status).toBe(400);
	});
});
