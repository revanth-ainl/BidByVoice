// Azure Speech: short-audio recognition and neural voices; needs the resource's region (BBV-64).
import type { Language } from "@/domain/types";
import { supports } from "../../catalog";
import { VoiceError } from "../../errors";
import { call } from "../http";
import type { Creds, ListenAdapter, SpeakAdapter } from "../types";

const CODE: Record<Language, string> = {
	hi: "hi-IN",
	te: "te-IN",
	kn: "kn-IN",
	en: "en-IN",
};

function region(creds: Creds): string {
	const r = creds.region?.trim().toLowerCase();
	if (!r) throw new VoiceError("not_configured", "Region not set");
	if (!/^[a-z0-9-]+$/.test(r))
		throw new VoiceError("bad_key", "Region not valid");
	return r;
}

function escapeXml(s: string): string {
	return s
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

export const azureListen: ListenAdapter = {
	async transcribe({ audio, language, creds, signal }) {
		const r = region(creds);
		if (!supports("azure", "listen", language))
			throw new VoiceError("unsupported_language");
		const res = await call(
			`https://${r}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=${CODE[language]}&format=detailed`,
			{
				method: "POST",
				headers: {
					"Ocp-Apim-Subscription-Key": creds.key,
					"Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000",
					Accept: "application/json",
				},
				body: audio,
			},
			signal,
		);
		const data = (await res.json()) as {
			RecognitionStatus?: string;
			DisplayText?: string;
			NBest?: Array<{ Display?: string; Confidence?: number }>;
		};
		const status = data.RecognitionStatus ?? "";
		if (status === "NoMatch" || status === "InitialSilenceTimeout")
			return { text: "", confidence: null };
		if (status !== "Success") throw new VoiceError("bad_audio", status);
		const best = data.NBest?.[0];
		return {
			text: (best?.Display ?? data.DisplayText ?? "").trim(),
			confidence: typeof best?.Confidence === "number" ? best.Confidence : null,
		};
	},
};

export const azureSpeak: SpeakAdapter = {
	async synthesize({ text, language, voice, rate, creds, signal }) {
		const r = region(creds);
		if (!supports("azure", "speak", language))
			throw new VoiceError("unsupported_language");
		const pct = Math.round((rate - 1) * 100);
		const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${CODE[language]}"><voice name="${escapeXml(voice)}"><prosody rate="${pct >= 0 ? "+" : ""}${pct}%">${escapeXml(text)}</prosody></voice></speak>`;
		const res = await call(
			`https://${r}.tts.speech.microsoft.com/cognitiveservices/v1`,
			{
				method: "POST",
				headers: {
					"Ocp-Apim-Subscription-Key": creds.key,
					"Content-Type": "application/ssml+xml",
					"X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
					"User-Agent": "BidByVoice",
				},
				body: ssml,
			},
			signal,
		);
		return { audio: await res.arrayBuffer(), contentType: "audio/mpeg" };
	},
};
