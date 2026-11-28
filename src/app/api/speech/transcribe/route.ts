// One utterance → text, with the chosen paid provider (BBV-54). The key is read here, on the server.
import type { NextRequest } from "next/server";
import { KEY_COOKIE } from "@/speech/server/keys";
import {
	failure,
	isLanguage,
	MAX_AUDIO_BYTES,
	transcribe,
} from "@/speech/server/run";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
	const length = Number(req.headers.get("content-length") ?? 0);
	if (length > MAX_AUDIO_BYTES + 4096)
		return Response.json({ error: "bad_audio" }, { status: 413 });
	const form = await req.formData().catch(() => null);
	const audio = form?.get("audio");
	const providerId = String(form?.get("provider") ?? "");
	const language = form?.get("language");
	const hint = form?.get("hint");
	if (!(audio instanceof Blob) || !isLanguage(language))
		return Response.json({ error: "bad_audio" }, { status: 400 });
	try {
		const t = await transcribe(
			providerId,
			language,
			await audio.arrayBuffer(),
			req.cookies.get(KEY_COOKIE)?.value,
			typeof hint === "string" ? hint : undefined,
		);
		return Response.json({
			text: t.text,
			confidence: t.confidence,
			provider: providerId,
		});
	} catch (e) {
		return failure(e);
	}
}
