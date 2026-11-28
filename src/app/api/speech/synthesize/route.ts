// Text → speech with the chosen paid provider (BBV-54). The browser plays the audio; the key stays here.
import type { NextRequest } from "next/server";
import { KEY_COOKIE } from "@/speech/server/keys";
import { failure, isLanguage, synthesize } from "@/speech/server/run";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
	const body = (await req.json().catch(() => null)) as {
		provider?: unknown;
		language?: unknown;
		text?: unknown;
		voice?: unknown;
		rate?: unknown;
	} | null;
	if (!body || !isLanguage(body.language) || typeof body.text !== "string")
		return Response.json({ error: "bad_audio" }, { status: 400 });
	try {
		const a = await synthesize(
			String(body.provider ?? ""),
			body.language,
			body.text,
			typeof body.voice === "string" ? body.voice : "",
			Number(body.rate) || 1,
			req.cookies.get(KEY_COOKIE)?.value,
		);
		return new Response(a.audio, {
			headers: { "Content-Type": a.contentType, "Cache-Control": "no-store" },
		});
	} catch (e) {
		return failure(e);
	}
}
