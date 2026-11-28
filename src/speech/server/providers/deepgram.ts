// Deepgram prerecorded transcription (BBV-67). Listening only, Hindi and English.
import type { Language } from "@/domain/types";
import { supports } from "../../catalog";
import { VoiceError } from "../../errors";
import { call } from "../http";
import type { ListenAdapter } from "../types";

const CODE: Partial<Record<Language, string>> = { hi: "hi", en: "en-IN" };

export const deepgramListen: ListenAdapter = {
	async transcribe({ audio, language, creds, signal }) {
		const code = CODE[language];
		if (!code || !supports("deepgram", "listen", language))
			throw new VoiceError("unsupported_language");
		const res = await call(
			`https://api.deepgram.com/v1/listen?model=nova-2&language=${code}&smart_format=true`,
			{
				method: "POST",
				headers: {
					Authorization: `Token ${creds.key}`,
					"Content-Type": "audio/wav",
				},
				body: audio,
			},
			signal,
		);
		const data = (await res.json()) as {
			results?: {
				channels?: Array<{
					alternatives?: Array<{ transcript?: string; confidence?: number }>;
				}>;
			};
		};
		const alt = data.results?.channels?.[0]?.alternatives?.[0];
		return {
			text: (alt?.transcript ?? "").trim(),
			confidence: typeof alt?.confidence === "number" ? alt.confidence : null,
		};
	},
};
