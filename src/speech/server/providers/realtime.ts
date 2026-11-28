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
