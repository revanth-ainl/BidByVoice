// OpenAI transcription (BBV-66). Listening only; the language is passed as a hint.
import type { Language } from "@/domain/types";
import { supports } from "../../catalog";
import { VoiceError } from "../../errors";
import { call } from "../http";
import type { ListenAdapter } from "../types";

const CODE: Record<Language, string> = {
	hi: "hi",
	te: "te",
	kn: "kn",
	en: "en",
};

export const openaiListen: ListenAdapter = {
	async transcribe({ audio, language, creds, signal }) {
		if (!supports("openai", "listen", language))
			throw new VoiceError("unsupported_language");
		const form = new FormData();
		form.append("file", new Blob([audio], { type: "audio/wav" }), "audio.wav");
		form.append("model", "gpt-4o-mini-transcribe");
		form.append("language", CODE[language]);
		form.append("response_format", "json");
		const res = await call(
			"https://api.openai.com/v1/audio/transcriptions",
			{
				method: "POST",
				headers: { Authorization: `Bearer ${creds.key}` },
				body: form,
			},
			signal,
		);
		const data = (await res.json()) as { text?: string };
		return { text: (data.text ?? "").trim(), confidence: null };
	},
};
