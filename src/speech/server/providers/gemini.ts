// Google Gemini for listening and speaking, with one Gemini API key (the same key Live uses).
// Listening: the Gemini transcription model, told the language; if it hears nothing or the model is not
// offered to this key, a general Gemini model is asked to write down the words instead.
// Speaking: the Gemini text-to-speech model with a prebuilt voice. It finds the language from the text, and
// "dheere bolo" is passed on as an instruction, since it has no numeric speaking rate.
import type { Language } from "@/domain/types";
import { supports } from "../../catalog";
import { VoiceError } from "../../errors";
import { call, fromBase64, toBase64 } from "../http";
import type { ListenAdapter, SpeakAdapter } from "../types";

const API = "https://generativelanguage.googleapis.com/v1beta/models";
export const GEMINI_TRANSCRIBE_MODEL = "gemini-3.5-transcribe";
export const GEMINI_FALLBACK_MODEL = "gemini-3.6-flash";
export const GEMINI_TTS_MODEL = "gemini-3.8-flash-tts";

const CODE: Record<Language, string> = {
	hi: "hi-IN",
	te: "te-IN",
	kn: "kn-IN",
	en: "en-IN",
};

const NAME: Record<Language, string> = {
	hi: "Hindi (often mixed with English words, written as spoken)",
	te: "Telugu",
	kn: "Kannada",
	en: "Indian English",
};

type Part = {
	text?: string;
	audioTranscription?: { text?: string };
	inlineData?: { mimeType?: string; data?: string };
};
type GenerateResponse = {
	candidates?: Array<{ content?: { parts?: Part[] } }>;
};

function parts(data: GenerateResponse): Part[] {
	return data.candidates?.[0]?.content?.parts ?? [];
}

async function generate(
	model: string,
	body: unknown,
	key: string,
	signal: AbortSignal,
): Promise<GenerateResponse> {
	const res = await call(
		`${API}/${model}:generateContent`,
		{
			method: "POST",
			headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
			body: JSON.stringify(body),
		},
		signal,
	);
	return (await res.json()) as GenerateResponse;
}

/** The words in a transcription answer, wherever the model put them. */
export function transcriptText(data: GenerateResponse): string {
	return parts(data)
		.map((p) => p.audioTranscription?.text ?? p.text ?? "")
		.join(" ")
		.replace(/\s+/g, " ")
		.trim();
}

/** A failure worth trying the general model for: the transcription model is missing or refused the call. */
function worthRetrying(e: unknown): boolean {
	return (
		e instanceof VoiceError && (e.kind === "other" || e.kind === "bad_audio")
	);
}

export const geminiListen: ListenAdapter = {
	async transcribe({ audio, language, creds, signal }) {
		if (!supports("gemini", "listen", language))
			throw new VoiceError("unsupported_language");
		const data = toBase64(audio);
		let text = "";
		try {
			text = transcriptText(
				await generate(
					GEMINI_TRANSCRIBE_MODEL,
					{
						contents: [
							{ parts: [{ inlineData: { mimeType: "audio/wav", data } }] },
						],
						generationConfig: {
							audioTranscriptionConfig: {
								languageCodes: [CODE[language]],
								mode: "VERBATIM",
							},
						},
					},
					creds.key,
					signal,
				),
			);
		} catch (e) {
			if (!worthRetrying(e)) throw e;
		}
		if (text) return { text, confidence: null };
		// Nothing heard, or the transcription model is not available: ask a general model once.
		const fallback = transcriptText(
			await generate(
				GEMINI_FALLBACK_MODEL,
				{
					contents: [
						{
							parts: [
								{
									text: `Write down exactly what is said in this audio, in ${NAME[language]}. Use the script a speaker of it would type. Reply with the words only. If nothing is said, reply with nothing.`,
								},
								{ inlineData: { mimeType: "audio/wav", data } },
							],
						},
					],
					generationConfig: { temperature: 0 },
				},
				creds.key,
				signal,
			),
		);
		return { text: fallback, confidence: null };
	},
};

/** 16-bit mono PCM in a WAV file, so the browser can play it. */
export function pcmToWav(pcm: ArrayBuffer, sampleRate: number): ArrayBuffer {
	const out = new ArrayBuffer(44 + pcm.byteLength);
	const v = new DataView(out);
	const ascii = (at: number, s: string) => {
		for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i));
	};
	ascii(0, "RIFF");
	v.setUint32(4, 36 + pcm.byteLength, true);
	ascii(8, "WAVE");
	ascii(12, "fmt ");
	v.setUint32(16, 16, true);
	v.setUint16(20, 1, true);
	v.setUint16(22, 1, true);
	v.setUint32(24, sampleRate, true);
	v.setUint32(28, sampleRate * 2, true);
	v.setUint16(32, 2, true);
	v.setUint16(34, 16, true);
	ascii(36, "data");
	v.setUint32(40, pcm.byteLength, true);
	new Uint8Array(out, 44).set(new Uint8Array(pcm));
	return out;
}

function isWav(buf: ArrayBuffer): boolean {
	const b = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
	return String.fromCharCode(...b) === "RIFF";
}

export const geminiSpeak: SpeakAdapter = {
	async synthesize({ text, language, voice, rate, creds, signal }) {
		if (!supports("gemini", "speak", language))
			throw new VoiceError("unsupported_language");
		const say = rate < 0.95 ? `Say slowly and clearly: ${text}` : text;
		const data = await generate(
			GEMINI_TTS_MODEL,
			{
				contents: [{ role: "user", parts: [{ text: say }] }],
				generationConfig: {
					responseModalities: ["AUDIO"],
					speechConfig: {
						voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
					},
				},
			},
			creds.key,
			signal,
		);
		const part = parts(data).find((p) => p.inlineData?.data);
		if (!part?.inlineData?.data)
			throw new VoiceError("other", "No audio returned");
		const raw = fromBase64(part.inlineData.data);
		// Usually a WAV file already; older answers are bare 24 kHz PCM.
		if (isWav(raw)) return { audio: raw, contentType: "audio/wav" };
		const rateMatch = /rate=(\d+)/.exec(part.inlineData.mimeType ?? "");
		const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
		return { audio: pcmToWav(raw, sampleRate), contentType: "audio/wav" };
	},
};
