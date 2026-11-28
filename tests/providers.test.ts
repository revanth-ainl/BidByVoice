// Contract tests for the paid voice providers (BBV-71): each adapter calls the right address with the key
// in the right place, reads the answer, and turns every failure into one error class. No real key needed.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Language } from "@/domain/types";
import { VoiceError, type VoiceErrorKind } from "@/speech/errors";
import { azureListen, azureSpeak } from "@/speech/server/providers/azure";
import { deepgramListen } from "@/speech/server/providers/deepgram";
import { elevenlabsSpeak } from "@/speech/server/providers/elevenlabs";
import { googleListen, googleSpeak } from "@/speech/server/providers/google";
import { openaiListen } from "@/speech/server/providers/openai";
import { sarvamListen, sarvamSpeak } from "@/speech/server/providers/sarvam";
import { LISTEN, SPEAK } from "@/speech/server/registry";
import type { Creds } from "@/speech/server/types";

const KEY = "sk-test-SECRET-1234";
const audio = new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0]).buffer;
const signal = new AbortController().signal;

type Call = { url: string; init: RequestInit };

function mockFetch(
	respond: (call: Call) => Response | Promise<Response>,
): Call[] {
	const calls: Call[] = [];
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string, init: RequestInit) => {
			const call = { url: String(url), init };
			calls.push(call);
			return respond(call);
		}),
	);
	return calls;
}

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});

const header = (init: RequestInit, name: string) =>
	new Headers(init.headers).get(name);

afterEach(() => {
	vi.unstubAllGlobals();
});

const listen = (
	adapter: (typeof LISTEN)[keyof typeof LISTEN],
	language: Language = "hi",
	creds: Creds = { key: KEY },
) => adapter?.transcribe({ audio, language, creds, signal });

const speak = (
	adapter: (typeof SPEAK)[keyof typeof SPEAK],
	language: Language = "hi",
	creds: Creds = { key: KEY },
	voice = "v1",
) =>
	adapter?.synthesize({
		text: "Namaste",
		language,
		voice,
		rate: 1,
		creds,
		signal,
	});

describe("Sarvam AI", () => {
	it("listens with the key in its own header and reads the transcript", async () => {
		const calls = mockFetch(() => json({ transcript: " Naye tender batao " }));
		const out = await listen(sarvamListen, "te");
		expect(out).toEqual({ text: "Naye tender batao", confidence: null });
		const { url, init } = calls[0];
		expect(url).toBe("https://api.sarvam.ai/speech-to-text");
		expect(init.method).toBe("POST");
		expect(header(init, "api-subscription-key")).toBe(KEY);
		const form = init.body as FormData;
		expect(form.get("language_code")).toBe("te-IN");
		expect(form.get("model")).toBe("saarika:v2.5");
		expect(form.get("file")).toBeInstanceOf(Blob);
	});

	it("speaks with Bulbul and returns WAV audio", async () => {
		const calls = mockFetch(() =>
			json({ audios: [Buffer.from("RIFFdata").toString("base64")] }),
		);
		const out = await speak(sarvamSpeak, "kn", { key: KEY }, "anushka");
		expect(out?.contentType).toBe("audio/wav");
		expect(Buffer.from(out?.audio ?? new ArrayBuffer(0)).toString()).toBe(
			"RIFFdata",
		);
		const { url, init } = calls[0];
		expect(url).toBe("https://api.sarvam.ai/text-to-speech");
		expect(header(init, "api-subscription-key")).toBe(KEY);
		expect(JSON.parse(init.body as string)).toMatchObject({
			text: "Namaste",
			target_language_code: "kn-IN",
			speaker: "anushka",
			model: "bulbul:v2",
			pace: 1,
		});
	});
});

describe("Google Cloud", () => {
	it("listens with the key in the query and reads transcript and confidence", async () => {
		const calls = mockFetch(() =>
			json({
				results: [{ alternatives: [{ transcript: "hello", confidence: 0.9 }] }],
			}),
		);
		const out = await listen(googleListen, "en");
		expect(out).toEqual({ text: "hello", confidence: 0.9 });
		const { url, init } = calls[0];
		expect(url).toBe(
			`https://speech.googleapis.com/v1/speech:recognize?key=${KEY}`,
		);
		expect(header(init, "authorization")).toBeNull();
		const body = JSON.parse(init.body as string);
		expect(body.config).toMatchObject({
			encoding: "LINEAR16",
			sampleRateHertz: 16000,
			languageCode: "en-IN",
		});
		expect(typeof body.audio.content).toBe("string");
	});

	it("hears nothing when there are no results", async () => {
		mockFetch(() => json({}));
		expect(await listen(googleListen)).toEqual({ text: "", confidence: null });
	});

	it("speaks MP3 with the chosen voice", async () => {
		const calls = mockFetch(() =>
			json({ audioContent: Buffer.from("ID3mp3").toString("base64") }),
		);
		const out = await speak(googleSpeak, "hi", { key: KEY }, "hi-IN-Wavenet-A");
		expect(out?.contentType).toBe("audio/mpeg");
		const { url, init } = calls[0];
		expect(url).toBe(
			`https://texttospeech.googleapis.com/v1/text:synthesize?key=${KEY}`,
		);
		expect(JSON.parse(init.body as string)).toMatchObject({
			input: { text: "Namaste" },
			voice: { languageCode: "hi-IN", name: "hi-IN-Wavenet-A" },
			audioConfig: { audioEncoding: "MP3", speakingRate: 1 },
		});
	});
});

describe("Azure Speech", () => {
	const creds = { key: KEY, region: "centralindia" };

	it("listens on the region's endpoint and reads the best result", async () => {
		const calls = mockFetch(() =>
			json({
				RecognitionStatus: "Success",
				NBest: [{ Display: "Isko rakh lo.", Confidence: 0.8 }],
			}),
		);
		const out = await listen(azureListen, "hi", creds);
		expect(out).toEqual({ text: "Isko rakh lo.", confidence: 0.8 });
		const { url, init } = calls[0];
		expect(url).toBe(
			"https://centralindia.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=hi-IN&format=detailed",
		);
		expect(header(init, "ocp-apim-subscription-key")).toBe(KEY);
		expect(header(init, "content-type")).toContain("audio/wav");
	});

	it("treats no match as hearing nothing, and other statuses as unclear audio", async () => {
		mockFetch(() => json({ RecognitionStatus: "NoMatch" }));
		expect(await listen(azureListen, "hi", creds)).toEqual({
			text: "",
			confidence: null,
		});
		mockFetch(() => json({ RecognitionStatus: "BabbleTimeout" }));
		await expect(listen(azureListen, "hi", creds)).rejects.toMatchObject({
			kind: "bad_audio",
		});
	});

	it("speaks with SSML, escaping the text", async () => {
		const calls = mockFetch(() => new Response(new Uint8Array([1, 2, 3])));
		const out = await azureSpeak.synthesize({
			text: "A & B <c>",
			language: "te",
			voice: "te-IN-ShrutiNeural",
			rate: 0.85,
			creds,
			signal,
		});
		expect(out.contentType).toBe("audio/mpeg");
		expect(out.audio.byteLength).toBe(3);
		const { url, init } = calls[0];
		expect(url).toBe(
			"https://centralindia.tts.speech.microsoft.com/cognitiveservices/v1",
		);
		expect(header(init, "ocp-apim-subscription-key")).toBe(KEY);
		expect(header(init, "content-type")).toBe("application/ssml+xml");
		const ssml = init.body as string;
		expect(ssml).toContain('xml:lang="te-IN"');
		expect(ssml).toContain('<voice name="te-IN-ShrutiNeural">');
		expect(ssml).toContain('rate="-15%"');
		expect(ssml).toContain("A &amp; B &lt;c&gt;");
	});

	it("needs a region", async () => {
		const fetchSpy = mockFetch(() => json({}));
		await expect(listen(azureListen, "hi", { key: KEY })).rejects.toMatchObject(
			{ kind: "not_configured" },
		);
		await expect(speak(azureSpeak, "hi", { key: KEY })).rejects.toMatchObject({
			kind: "not_configured",
		});
		expect(fetchSpy).toHaveLength(0);
	});
});

describe("ElevenLabs", () => {
	it("speaks with the voice in the path and the key in its own header", async () => {
		const calls = mockFetch(() => new Response(new Uint8Array([9, 9])));
		const out = await speak(elevenlabsSpeak, "en", { key: KEY }, "voice-1");
		expect(out?.contentType).toBe("audio/mpeg");
		const { url, init } = calls[0];
		expect(url).toBe(
			"https://api.elevenlabs.io/v1/text-to-speech/voice-1?output_format=mp3_44100_128",
		);
		expect(header(init, "xi-api-key")).toBe(KEY);
		expect(JSON.parse(init.body as string)).toMatchObject({
			text: "Namaste",
			model_id: "eleven_multilingual_v2",
		});
	});

	it("is not used for Telugu", async () => {
		const calls = mockFetch(() => json({}));
		await expect(speak(elevenlabsSpeak, "te")).rejects.toMatchObject({
			kind: "unsupported_language",
		});
		expect(calls).toHaveLength(0);
	});
});

describe("OpenAI", () => {
	it("transcribes with a bearer key and a language hint", async () => {
		const calls = mockFetch(() => json({ text: "Are we eligible?" }));
		const out = await listen(openaiListen, "kn");
		expect(out).toEqual({ text: "Are we eligible?", confidence: null });
		const { url, init } = calls[0];
		expect(url).toBe("https://api.openai.com/v1/audio/transcriptions");
		expect(header(init, "authorization")).toBe(`Bearer ${KEY}`);
		const form = init.body as FormData;
		expect(form.get("model")).toBe("gpt-4o-mini-transcribe");
		expect(form.get("language")).toBe("kn");
		expect(form.get("response_format")).toBe("json");
	});
});

describe("Deepgram", () => {
	it("transcribes WAV with a token header", async () => {
		const calls = mockFetch(() =>
			json({
				results: {
					channels: [
						{ alternatives: [{ transcript: "next", confidence: 0.97 }] },
					],
				},
			}),
		);
		const out = await listen(deepgramListen, "en");
		expect(out).toEqual({ text: "next", confidence: 0.97 });
		const { url, init } = calls[0];
		expect(url).toBe(
			"https://api.deepgram.com/v1/listen?model=nova-2&language=en-IN&smart_format=true",
		);
		expect(header(init, "authorization")).toBe(`Token ${KEY}`);
		expect(header(init, "content-type")).toBe("audio/wav");
	});

	it("is not used for Kannada", async () => {
		const calls = mockFetch(() => json({}));
		await expect(listen(deepgramListen, "kn")).rejects.toMatchObject({
			kind: "unsupported_language",
		});
		expect(calls).toHaveLength(0);
	});
});

describe("every adapter sorts failures into the same classes", () => {
	const cases: Array<[string, () => Promise<unknown> | undefined]> = [
		["sarvam listen", () => listen(sarvamListen)],
		["sarvam speak", () => speak(sarvamSpeak)],
		["google listen", () => listen(googleListen)],
		["google speak", () => speak(googleSpeak)],
		[
			"azure listen",
			() => listen(azureListen, "hi", { key: KEY, region: "eastus" }),
		],
		[
			"azure speak",
			() => speak(azureSpeak, "hi", { key: KEY, region: "eastus" }),
		],
		["elevenlabs speak", () => speak(elevenlabsSpeak, "en")],
		["openai listen", () => listen(openaiListen)],
		["deepgram listen", () => listen(deepgramListen, "en")],
	];

	const failures: Array<[string, () => Response | never, VoiceErrorKind]> = [
		["401", () => json({ error: "unauthorized" }, 401), "bad_key"],
		["402", () => json({ error: "payment required" }, 402), "no_credit"],
		[
			"quota message",
			() => json({ error: "You exceeded your current quota" }, 429),
			"no_credit",
		],
		["429", () => json({ error: "slow down" }, 429), "rate_limited"],
		["500", () => json({ error: "boom" }, 500), "unreachable"],
		[
			"network failure",
			() => {
				throw new TypeError("fetch failed");
			},
			"unreachable",
		],
	];

	for (const [name, run] of cases)
		for (const [what, respond, kind] of failures)
			it(`${name}: ${what} → ${kind}`, async () => {
				mockFetch(respond);
				const err = await Promise.resolve(run()).catch((e) => e);
				expect(err).toBeInstanceOf(VoiceError);
				expect((err as VoiceError).kind).toBe(kind);
			});

	it("never puts the key in an error message", async () => {
		for (const [, run] of cases)
			for (const [, respond] of failures) {
				mockFetch(respond);
				const err = (await Promise.resolve(run()).catch((e) => e)) as Error;
				expect(String(err.message)).not.toContain(KEY);
				expect(String(err.stack ?? "")).not.toContain(KEY);
			}
	});
});

describe("registry", () => {
	it("registers every paid adapter for the kinds the catalog offers", () => {
		expect(Object.keys(LISTEN).sort()).toEqual(
			["azure", "deepgram", "fake", "google", "openai", "sarvam"].sort(),
		);
		expect(Object.keys(SPEAK).sort()).toEqual(
			["azure", "elevenlabs", "fake", "google", "sarvam"].sort(),
		);
	});
});
