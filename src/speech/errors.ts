// What went wrong with a paid voice provider, in one of a few classes (BBV-61), and how long to leave it
// out afterwards. Shared by the server (which classifies) and the browser (which falls back and tells the user).

export type VoiceErrorKind =
	| "not_configured"
	| "bad_key"
	| "no_credit"
	| "rate_limited"
	| "unreachable"
	| "unsupported_language"
	| "bad_audio"
	| "other";

export class VoiceError extends Error {
	constructor(
		readonly kind: VoiceErrorKind,
		message?: string,
	) {
		super(message ?? kind);
		this.name = "VoiceError";
	}
}

/** Sort an HTTP failure from a provider into a class. The body is read only for these words. */
export function classifyHttp(status: number, body = ""): VoiceErrorKind {
	const b = body.toLowerCase();
	if (/quota|credit|balance|insufficient|billing|payment|exceeded your/.test(b))
		return "no_credit";
	// Google answers a wrong API key with 400 "API key not valid".
	if (/api key not valid|api_key_invalid|invalid api key/.test(b))
		return "bad_key";
	if (status === 401 || status === 403) return "bad_key";
	if (status === 402) return "no_credit";
	if (status === 429) return "rate_limited";
	if (status === 400 || status === 415 || status === 422) {
		if (/language|locale/.test(b)) return "unsupported_language";
		// A wrong voice or model name is a set-up problem, not unclear audio: fall back.
		if (/voice|speaker|model/.test(b)) return "other";
		return "bad_audio";
	}
	if (status === 404) return /voice|model/.test(b) ? "other" : "unreachable";
	if (status >= 500) return "unreachable";
	return "other";
}

/** How long a provider is left out after each kind of failure, in milliseconds. */
export const SKIP_MS: Record<VoiceErrorKind, number> = {
	not_configured: 0,
	bad_key: 24 * 60 * 60 * 1000,
	no_credit: 60 * 60 * 1000,
	rate_limited: 2 * 60 * 1000,
	unreachable: 60 * 1000,
	unsupported_language: 24 * 60 * 60 * 1000,
	bad_audio: 0,
	other: 60 * 1000,
};

/** Only provider problems move on to another provider; unclear audio would fail everywhere. */
export function shouldFallBack(kind: VoiceErrorKind): boolean {
	return kind !== "bad_audio";
}

/** The fixed words for each result, the same on the Test button, the cards and the notices (BBV-60). */
export const RESULT_WORDS: Record<VoiceErrorKind | "ok", string> = {
	ok: "Working",
	not_configured: "Key not set",
	bad_key: "Key not accepted",
	no_credit: "No credit left",
	rate_limited: "Too many requests, try later",
	unreachable: "Can't reach the provider",
	unsupported_language: "Language not supported",
	bad_audio: "Couldn't hear that clearly",
	other: "Something else went wrong",
};
