// The Test button (BBV-60): one real, cheap call. Listening transcribes half a second of silence; speaking
// says "Test." and passes on the first audio. The answer is one of the fixed result classes, with the time.
import type { NextRequest } from "next/server";
import { type ProviderId, provider, voicesFor } from "@/speech/catalog";
import { VoiceError, type VoiceErrorKind } from "@/speech/errors";
import { KEY_COOKIE } from "@/speech/server/keys";
import { isLanguage, synthesize, transcribe } from "@/speech/server/run";

export const dynamic = "force-dynamic";

/** Half a second of silence, 16 kHz mono 16-bit WAV. */
function silentWav(): ArrayBuffer {
	const samples = 8000;
	const buf = new ArrayBuffer(44 + samples * 2);
	const v = new DataView(buf);
	const w = (o: number, s: string) => {
		for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
	};
	w(0, "RIFF");
	v.setUint32(4, 36 + samples * 2, true);
	w(8, "WAVE");
	w(12, "fmt ");
	v.setUint32(16, 16, true);
	v.setUint16(20, 1, true);
	v.setUint16(22, 1, true);
	v.setUint32(24, 16000, true);
	v.setUint32(28, 32000, true);
	v.setUint16(32, 2, true);
	v.setUint16(34, 16, true);
	w(36, "data");
	v.setUint32(40, samples * 2, true);
	return buf;
}

export async function POST(req: NextRequest) {
	const body = (await req.json().catch(() => null)) as {
		provider?: unknown;
		kind?: unknown;
		language?: unknown;
	} | null;
	const id = String(body?.provider ?? "");
	const kind = body?.kind === "speak" ? "speak" : "listen";
	const language = isLanguage(body?.language) ? body.language : "en";
	const cookie = req.cookies.get(KEY_COOKIE)?.value;
	const started = Date.now();
	let result: VoiceErrorKind | "ok" = "ok";
	try {
		if (kind === "listen") await transcribe(id, language, silentWav(), cookie);
		else {
			const voice =
				voicesFor(id as ProviderId, language)[0]?.id ??
				provider(id as ProviderId).speak?.voices.en?.[0]?.id ??
				"";
			await synthesize(id, language, "Test.", voice, 1, cookie);
		}
	} catch (e) {
		result = e instanceof VoiceError ? e.kind : "other";
	}
	return Response.json({ result, ms: Date.now() - started });
}
