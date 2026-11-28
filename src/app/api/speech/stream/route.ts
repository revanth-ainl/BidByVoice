// Live words (BBV-68): where and how the browser may stream to a streaming provider, with a short-lived
// token. The real key is used here only to ask for that token, and is never returned.
import type { NextRequest } from "next/server";
import { provider } from "@/speech/catalog";
import { VoiceError } from "@/speech/errors";
import { credsFor, KEY_COOKIE, unseal } from "@/speech/server/keys";
import { deepgramStream } from "@/speech/server/providers/deepgram";
import { failure, isLanguage } from "@/speech/server/run";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
	const body = (await req.json().catch(() => null)) as {
		provider?: unknown;
		language?: unknown;
	} | null;
	try {
		if (!isLanguage(body?.language)) throw new VoiceError("bad_audio");
		if (body?.provider !== "deepgram") throw new VoiceError("not_configured");
		const family = provider("deepgram").keyFamily;
		const creds = family
			? credsFor(family, unseal(req.cookies.get(KEY_COOKIE)?.value))
			: null;
		if (!creds) throw new VoiceError("not_configured");
		const s = await deepgramStream(
			body.language,
			creds,
			AbortSignal.timeout(8000),
		);
		return Response.json(s, { headers: { "Cache-Control": "no-store" } });
	} catch (e) {
		return failure(e);
	}
}
