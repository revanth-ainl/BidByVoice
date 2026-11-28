// Start a Live session (BBV-74): returns a short-lived secret for this one session, never the key.
import type { NextRequest } from "next/server";
import { VoiceError } from "@/speech/errors";
import { credsFor, KEY_COOKIE, unseal } from "@/speech/server/keys";
import { openaiLiveSession } from "@/speech/server/providers/realtime";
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
		if (body?.provider !== "openai") throw new VoiceError("not_configured");
		const creds = credsFor(
			"openai",
			unseal(req.cookies.get(KEY_COOKIE)?.value),
		);
		if (!creds) throw new VoiceError("not_configured");
		const s = await openaiLiveSession(
			languages,
			creds,
			AbortSignal.timeout(10000),
		);
		return Response.json(s, { headers: { "Cache-Control": "no-store" } });
	} catch (e) {
		return failure(e);
	}
}
