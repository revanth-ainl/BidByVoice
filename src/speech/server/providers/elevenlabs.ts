// ElevenLabs: natural voices (BBV-65). Speaking only.
// Hindi and English use Multilingual v2, which also takes a speaking rate. Telugu and Kannada are not in
// Multilingual v2, so they use Eleven v4 (90+ languages), told the language; if this key cannot use v4,
// Eleven v3 (70+ languages, also with Telugu and Kannada) is tried once.
import type { Language } from "@/domain/types";
import { supports } from "../../catalog";
import { VoiceError } from "../../errors";
import { call } from "../http";
import type { SpeakAdapter } from "../types";

export const ELEVENLABS_MODEL: Record<Language, string> = {
	hi: "eleven_multilingual_v2",
	en: "eleven_multilingual_v2",
	te: "eleven_v4",
	kn: "eleven_v4",
};
export const ELEVENLABS_FALLBACK_MODEL = "eleven_v3";

async function convert(
	model: string,
	{
		text,
		language,
		voice,
		rate,
		key,
		signal,
	}: {
		text: string;
		language: Language;
		voice: string;
		rate: number;
		key: string;
		signal: AbortSignal;
	},
): Promise<ArrayBuffer> {
	const multilingual = model === "eleven_multilingual_v2";
	const body: Record<string, unknown> = { text, model_id: model };
	// Multilingual v2 takes no language code but does take a speed; the newer models are the other way round.
	if (multilingual)
		body.voice_settings = { speed: Math.max(0.7, Math.min(1.2, rate)) };
	else body.language_code = language;
	const res = await call(
		`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`,
		{
			method: "POST",
			headers: {
				"xi-api-key": key,
				"Content-Type": "application/json",
				Accept: "audio/mpeg",
			},
			body: JSON.stringify(body),
		},
		signal,
	);
	return res.arrayBuffer();
}

export const elevenlabsSpeak: SpeakAdapter = {
	async synthesize({ text, language, voice, rate, creds, signal }) {
		if (!supports("elevenlabs", "speak", language))
			throw new VoiceError("unsupported_language");
		const model = ELEVENLABS_MODEL[language];
		const input = { text, language, voice, rate, key: creds.key, signal };
		try {
			return { audio: await convert(model, input), contentType: "audio/mpeg" };
		} catch (e) {
			// Only a model this key cannot use is worth another try; a wrong key or no credit is not.
			const retry =
				model !== "eleven_multilingual_v2" &&
				e instanceof VoiceError &&
				(e.kind === "other" || e.kind === "unsupported_language");
			if (!retry) throw e;
			return {
				audio: await convert(ELEVENLABS_FALLBACK_MODEL, input),
				contentType: "audio/mpeg",
			};
		}
	},
};
