// Live voice-to-voice (BBV-74, 75): a short-lived session secret from OpenAI Realtime, minted here with the
// real key. The session's only way to act is the bidbyvoice tool, which hands the user's exact words to our
// engine; the model must say our reply word for word. So the read-back and the spoken "haan" still decide.
import type { Language } from "@/domain/types";
import { provider } from "../../catalog";
import { VoiceError } from "../../errors";
import { call } from "../http";
import type { Creds } from "../types";

const LANGUAGE_NAME: Record<Language, string> = {
	hi: "Hindi (Hindi-English mixed is normal)",
	te: "Telugu",
	kn: "Kannada",
	en: "Indian English",
};

export function instructions(languages: Language[]): string {
	const langs = languages.map((l) => LANGUAGE_NAME[l]).join(" or ");
	return [
		"You are only the voice of BidByVoice, a government-tender assistant. You never decide, answer or act on your own.",
		"For every sentence the user says, call the bidbyvoice tool with the user's exact words, in the language and script they used.",
		"Then say the tool's `say` text exactly, word for word, in the same language, adding nothing and leaving nothing out. If `say` is empty, stay silent.",
		"Never invent tenders, amounts, dates or decisions. Never say a change is saved unless the tool's text says so. Never offer to submit a bid on a portal.",
		`The user speaks ${langs}. Keep English words such as tender, EMD, match and Go as they are.`,
	].join(" ");
}

export const BIDBYVOICE_TOOL = {
	type: "function",
	name: "bidbyvoice",
	description:
		"Pass the user's exact words to BidByVoice. Returns { say }: the reply to speak word for word.",
	parameters: {
		type: "object",
		properties: {
			utterance: {
				type: "string",
				description: "Exactly what the user said.",
			},
		},
		required: ["utterance"],
	},
};

export async function openaiLiveSession(
	languages: Language[],
	creds: Creds,
	signal: AbortSignal,
): Promise<{
	secret: string;
	model: string;
	callUrl: string;
	expiresAt: number | null;
}> {
	const live = provider("openai").live;
	if (!live) throw new VoiceError("not_configured");
	if (!languages.every((l) => live.languages.includes(l)))
		throw new VoiceError("unsupported_language");
	const res = await call(
		"https://api.openai.com/v1/realtime/client_secrets",
		{
			method: "POST",
			headers: {
				Authorization: `Bearer ${creds.key}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				expires_after: { anchor: "created_at", seconds: 600 },
				session: {
					type: "realtime",
					model: live.model,
					instructions: instructions(languages),
					audio: {
						input: {
							transcription: {
								model: "gpt-4o-mini-transcribe",
								...(languages.length === 1 ? { language: languages[0] } : {}),
							},
							turn_detection: { type: "server_vad" },
						},
						output: { voice: live.voice },
					},
					tools: [BIDBYVOICE_TOOL],
					tool_choice: "auto",
				},
			}),
		},
		signal,
	);
	const data = (await res.json()) as { value?: string; expires_at?: number };
	if (!data.value) throw new VoiceError("other");
	return {
		secret: data.value,
		model: live.model,
		callUrl: `https://api.openai.com/v1/realtime/calls?model=${live.model}`,
		expiresAt: data.expires_at ?? null,
	};
}

/** The Live setup for Gemini: our instructions, the one tool, audio out, words heard in and out. */
export function geminiSetup(languages: Language[]) {
	const live = provider("gemini").live;
	if (!live) throw new VoiceError("not_configured");
	return {
		model: `models/${live.model}`,
		generationConfig: {
			responseModalities: ["AUDIO"],
			speechConfig: {
				voiceConfig: { prebuiltVoiceConfig: { voiceName: live.voice } },
			},
		},
		systemInstruction: { parts: [{ text: instructions(languages) }] },
		tools: [
			{
				functionDeclarations: [
					{
						name: BIDBYVOICE_TOOL.name,
						description: BIDBYVOICE_TOOL.description,
						parameters: {
							type: "OBJECT",
							properties: {
								utterance: {
									type: "STRING",
									description: "Exactly what the user said.",
								},
							},
							required: ["utterance"],
						},
					},
				],
			},
		],
		inputAudioTranscription: {},
		outputAudioTranscription: {},
	};
}

/**
 * Live with Gemini (BBV-74): a single-use token from the Gemini API, minted here with the real key. The token
 * locks the setup (our instructions and our tool), so the page cannot use it for anything else.
 */
export async function geminiLiveSession(
	languages: Language[],
	creds: Creds,
	signal: AbortSignal,
	now: Date = new Date(),
): Promise<{
	secret: string;
	wsUrl: string;
	setup: ReturnType<typeof geminiSetup>;
}> {
	const live = provider("gemini").live;
	if (!live) throw new VoiceError("not_configured");
	if (!languages.every((l) => live.languages.includes(l)))
		throw new VoiceError("unsupported_language");
	const setup = geminiSetup(languages);
	const res = await call(
		"https://generativelanguage.googleapis.com/v1alpha/auth_tokens",
		{
			method: "POST",
			headers: {
				"x-goog-api-key": creds.key,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				uses: 1,
				expireTime: new Date(now.getTime() + 10 * 60_000).toISOString(),
				newSessionExpireTime: new Date(now.getTime() + 60_000).toISOString(),
				bidiGenerateContentSetup: setup,
			}),
		},
		signal,
	);
	const data = (await res.json()) as { name?: string };
	if (!data.name) throw new VoiceError("other");
	return {
		secret: data.name,
		wsUrl: `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(data.name)}`,
		setup,
	};
}
