// Google Cloud Speech-to-Text and Text-to-Speech, with an API key (BBV-63).
import type { Language } from "@/domain/types";
import { supports } from "../../catalog";
import { VoiceError } from "../../errors";
import { call, fromBase64, toBase64 } from "../http";
import type { ListenAdapter, SpeakAdapter } from "../types";

const CODE: Record<Language, string> = {
	hi: "hi-IN",
	te: "te-IN",
	kn: "kn-IN",
	en: "en-IN",
};

export const googleListen: ListenAdapter = {
	async transcribe({ audio, language, creds, signal }) {
		if (!supports("google", "listen", language))
			throw new VoiceError("unsupported_language");
		const res = await call(
			`https://speech.googleapis.com/v1/speech:recognize?key=${encodeURIComponent(creds.key)}`,
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					config: {
						encoding: "LINEAR16",
						sampleRateHertz: 16000,
						languageCode: CODE[language],
						enableAutomaticPunctuation: true,
					},
					audio: { content: toBase64(audio) },
				}),
			},
			signal,
		);
		const data = (await res.json()) as {
			results?: Array<{
				alternatives?: Array<{ transcript?: string; confidence?: number }>;
			}>;
		};
		const alt = data.results?.[0]?.alternatives?.[0];
		return {
			text: (alt?.transcript ?? "").trim(),
			confidence: typeof alt?.confidence === "number" ? alt.confidence : null,
		};
	},
};

export const googleSpeak: SpeakAdapter = {
	async synthesize({ text, language, voice, rate, creds, signal }) {
		if (!supports("google", "speak", language))
			throw new VoiceError("unsupported_language");
		const res = await call(
			`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(creds.key)}`,
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					input: { text },
					voice: { languageCode: CODE[language], name: voice },
					audioConfig: { audioEncoding: "MP3", speakingRate: rate },
				}),
			},
			signal,
		);
		const data = (await res.json()) as { audioContent?: string };
		if (!data.audioContent) throw new VoiceError("other", "No audio returned");
		return { audio: fromBase64(data.audioContent), contentType: "audio/mpeg" };
	},
};
