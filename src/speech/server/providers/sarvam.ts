// Sarvam AI: listening (Saarika) and speaking (Bulbul), built for Indian languages (BBV-56, BBV-57).
import type { Language } from "@/domain/types";
import { supports } from "../../catalog";
import { VoiceError } from "../../errors";
import { call, fromBase64 } from "../http";
import type { ListenAdapter, SpeakAdapter } from "../types";

const CODE: Record<Language, string> = {
	hi: "hi-IN",
	te: "te-IN",
	kn: "kn-IN",
	en: "en-IN",
};

export const sarvamListen: ListenAdapter = {
	async transcribe({ audio, language, creds, signal }) {
		if (!supports("sarvam", "listen", language))
			throw new VoiceError("unsupported_language");
		const form = new FormData();
		form.append("file", new Blob([audio], { type: "audio/wav" }), "audio.wav");
		form.append("model", "saarika:v2.5");
		form.append("language_code", CODE[language]);
		const res = await call(
			"https://api.sarvam.ai/speech-to-text",
			{
				method: "POST",
				headers: { "api-subscription-key": creds.key },
				body: form,
			},
			signal,
		);
		const data = (await res.json()) as { transcript?: string };
		return { text: (data.transcript ?? "").trim(), confidence: null };
	},
};

export const sarvamSpeak: SpeakAdapter = {
	async synthesize({ text, language, voice, rate, creds, signal }) {
		if (!supports("sarvam", "speak", language))
			throw new VoiceError("unsupported_language");
		const res = await call(
			"https://api.sarvam.ai/text-to-speech",
			{
				method: "POST",
				headers: {
					"api-subscription-key": creds.key,
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					text,
					target_language_code: CODE[language],
					speaker: voice,
					model: "bulbul:v2",
					pace: rate,
					speech_sample_rate: 22050,
				}),
			},
			signal,
		);
		const data = (await res.json()) as { audios?: string[] };
		const first = data.audios?.[0];
		if (!first) throw new VoiceError("other", "No audio returned");
		return { audio: fromBase64(first), contentType: "audio/wav" };
	},
};
