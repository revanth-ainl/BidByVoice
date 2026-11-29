// Running a provider for one request: check it exists, has a key and does the language; apply the limits
// and the time limit; turn any failure into a class the browser can act on (BBV-54).
import type { Language } from "@/domain/types";
import {
	type ProviderId,
	provider,
	supports,
	type VoiceKind,
} from "../catalog";
import { VoiceError, type VoiceErrorKind } from "../errors";
import { credsFor, unseal } from "./keys";
import { fakeEnabled, LISTEN, SPEAK } from "./registry";
import type { Audio, Creds, Transcript } from "./types";

export const LANGUAGES: Language[] = ["hi", "te", "kn", "en"];
export const MAX_AUDIO_BYTES = 2 * 1024 * 1024; // about a minute of 16 kHz speech
export const MAX_TEXT = 2000;

export function isLanguage(x: unknown): x is Language {
	return typeof x === "string" && (LANGUAGES as string[]).includes(x);
}

function prepare(
	id: string,
	kind: VoiceKind,
	language: Language,
	cookie: string | undefined,
): { creds: Creds; id: ProviderId } {
	const known = [
		"sarvam",
		"google",
		"azure",
		"elevenlabs",
		"openai",
		"deepgram",
		"gemini",
		"fake",
	];
	if (!known.includes(id))
		throw new VoiceError("not_configured", "Unknown provider");
	const pid = id as ProviderId;
	if (pid === "fake" && !fakeEnabled()) throw new VoiceError("not_configured");
	const adapter = kind === "listen" ? LISTEN[pid] : SPEAK[pid];
	if (!adapter) throw new VoiceError("not_configured");
	if (!supports(pid, kind, language))
		throw new VoiceError("unsupported_language");
	const family = provider(pid).keyFamily;
	const creds = family ? credsFor(family, unseal(cookie)) : null;
	if (!creds) throw new VoiceError("not_configured");
	if (provider(pid).needsRegion && !creds.region)
		throw new VoiceError("not_configured");
	return { creds, id: pid };
}

/** A time limit for one try (BBV-61): about twice the audio length for listening, never under 8 s. */
function deadline(ms: number): AbortSignal {
	return AbortSignal.timeout(ms);
}

export async function transcribe(
	id: string,
	language: Language,
	audio: ArrayBuffer,
	cookie: string | undefined,
	hint?: string,
): Promise<Transcript> {
	if (audio.byteLength > MAX_AUDIO_BYTES)
		throw new VoiceError("bad_audio", "Audio too long");
	if (audio.byteLength < 44) throw new VoiceError("bad_audio", "No audio");
	const { creds, id: pid } = prepare(id, "listen", language, cookie);
	const seconds = (audio.byteLength - 44) / 32000;
	const adapter = LISTEN[pid];
	if (!adapter) throw new VoiceError("not_configured");
	return adapter.transcribe({
		audio,
		language,
		creds,
		signal: deadline(Math.max(8000, seconds * 2000)),
		hint: pid === "fake" ? hint : undefined,
	});
}

export async function synthesize(
	id: string,
	language: Language,
	text: string,
	voice: string,
	rate: number,
	cookie: string | undefined,
): Promise<Audio> {
	const clean = text.trim();
	if (!clean) throw new VoiceError("bad_audio", "No text");
	if (clean.length > MAX_TEXT) throw new VoiceError("other", "Text too long");
	const { creds, id: pid } = prepare(id, "speak", language, cookie);
	const adapter = SPEAK[pid];
	if (!adapter) throw new VoiceError("not_configured");
	return adapter.synthesize({
		text: clean,
		language,
		voice,
		rate: Math.max(0.5, Math.min(1.5, rate || 1)),
		creds,
		signal: deadline(15000),
	});
}

/** A failure as JSON: the class only, never a key or a provider's raw message. */
export function failure(e: unknown): Response {
	const kind: VoiceErrorKind = e instanceof VoiceError ? e.kind : "other";
	const status =
		kind === "not_configured" ? 400 : kind === "bad_audio" ? 422 : 502;
	return Response.json({ error: kind }, { status });
}
