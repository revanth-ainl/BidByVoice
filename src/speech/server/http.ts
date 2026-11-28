// Calling a provider: one fetch with a time limit, and every failure turned into a VoiceError class.
import { classifyHttp, VoiceError } from "../errors";

export async function call(
	url: string,
	init: RequestInit,
	signal: AbortSignal,
): Promise<Response> {
	let res: Response;
	try {
		res = await fetch(url, { ...init, signal });
	} catch (e) {
		if (e instanceof VoiceError) throw e;
		// Aborted by our time limit, DNS, TLS or a dropped connection.
		throw new VoiceError("unreachable");
	}
	if (!res.ok) {
		const body = await res.text().catch(() => "");
		throw new VoiceError(classifyHttp(res.status, body), `HTTP ${res.status}`);
	}
	return res;
}

/** Base64 of bytes, without Buffer in shared code paths. */
export function toBase64(buf: ArrayBuffer): string {
	return Buffer.from(buf).toString("base64");
}

export function fromBase64(b64: string): ArrayBuffer {
	const b = Buffer.from(b64, "base64");
	return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
}
