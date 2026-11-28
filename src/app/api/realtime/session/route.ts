// Start a Live session (BBV-74) with OpenAI or Gemini: returns a short-lived secret for this one session,
// never the key.
import type { NextRequest } from "next/server";
import { VoiceError } from "@/speech/errors";
import { credsFor, KEY_COOKIE, unseal } from "@/speech/server/keys";
import {
	geminiLiveSession,
	openaiLiveSession,
} from "@/speech/server/providers/realtime";
import { failure, isLanguage } from "@/speech/server/run";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
	const body = (await req.json().catch(() => null)) as {
		provider?: unknown;
		languages?: unknown;
	} | null;
	try {
		const languages = Array.isArray(body?.languages)
			? body.languages.filter(isLanguage)
			: [];
		if (!languages.length) throw new VoiceError("unsupported_language");
		const id = body?.provider;
		if (id !== "openai" && id !== "gemini")
			throw new VoiceError("not_configured");
		const creds = credsFor(id, unseal(req.cookies.get(KEY_COOKIE)?.value));
		if (!creds) throw new VoiceError("not_configured");
		const signal = AbortSignal.timeout(10000);
		const s =
			id === "openai"
				? await openaiLiveSession(languages, creds, signal)
				: await geminiLiveSession(languages, creds, signal);
		return Response.json(s, { headers: { "Cache-Control": "no-store" } });
	} catch (e) {
		return failure(e);
	}
}
