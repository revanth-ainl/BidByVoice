// One resolver (BBV-52): which provider listens and which speaks for a language. The Voice screen and the
// live app both call it, so the screen never shows a provider other than the one in use.
import type { Language } from "@/domain/types";
import {
	CATALOG,
	type KeyFamily,
	type ProviderId,
	provider,
	supports,
	type VoiceKind,
	voicesFor,
} from "./catalog";

/** A choice per language: a provider, or "auto" (the best one with a key, else the browser). */
export type Choice = ProviderId | "auto";

export type VoicePrefs = {
	listen: Partial<Record<Language, Choice>>;
	speak: Partial<Record<Language, Choice>>;
	/** Voice per provider and language, so switching provider and back keeps the choice. */
	voices: Partial<Record<ProviderId, Partial<Record<Language, string>>>>;
	/** Interrupt a reply by speaking (BBV-69). */
	bargeIn: "off" | "on" | "headphones";
	/** Soft limit per provider, in the provider's currency (BBV-70). */
	softLimit: Partial<Record<ProviderId, number>>;
	/** Live voice-to-voice (BBV-73–76): off unless chosen. */
	live: boolean;
	/** A Live session ends by itself after this many minutes (cost guard). */
	liveMaxMinutes: number;
};

export const DEFAULT_PREFS: VoicePrefs = {
	listen: {},
	speak: {},
	voices: {},
	bargeIn: "off",
	softLimit: {},
	live: false,
	liveMaxMinutes: 10,
};

export type KeyState = {
	set: boolean;
	/** Last characters only, e.g. "a1f". Never the key. */
	tail: string | null;
	source: "typed" | "server" | null;
	region?: string | null;
};

export type KeyStatus = Partial<Record<KeyFamily, KeyState>>;

/** Order for "auto": Indian-language specialists first for Indian languages. */
const AUTO_ORDER: Record<Language, ProviderId[]> = {
	hi: [
		"sarvam",
		"google",
		"azure",
		"gemini",
		"openai",
		"elevenlabs",
		"deepgram",
	],
	te: [
		"sarvam",
		"google",
		"azure",
		"gemini",
		"openai",
		"elevenlabs",
		"deepgram",
	],
	kn: [
		"sarvam",
		"google",
		"azure",
		"gemini",
		"openai",
		"elevenlabs",
		"deepgram",
	],
	en: [
		"sarvam",
		"google",
		"azure",
		"gemini",
		"openai",
		"deepgram",
		"elevenlabs",
	],
};

export function hasKey(id: ProviderId, keys: KeyStatus): boolean {
	const family = provider(id).keyFamily;
	if (!family) return true;
	const k = keys[family];
	if (!k?.set) return false;
	return provider(id).needsRegion ? Boolean(k.region) : true;
}

/** Usable now: has a key, does the language, and is not being left out after a failure. */
export function usable(
	id: ProviderId,
	kind: VoiceKind,
	language: Language,
	keys: KeyStatus,
	skipped: (id: ProviderId, kind: VoiceKind, language: Language) => boolean,
	allowTest = false,
): boolean {
	const p = provider(id);
	if (p.testOnly && !allowTest) return false;
	return (
		supports(id, kind, language) &&
		hasKey(id, keys) &&
		!skipped(id, kind, language)
	);
}

export type Resolved = { provider: ProviderId; voice: string | null };

export function resolve(
	kind: VoiceKind,
	language: Language,
	prefs: VoicePrefs,
	keys: KeyStatus,
	skipped: (
		id: ProviderId,
		kind: VoiceKind,
		language: Language,
	) => boolean = () => false,
	allowTest = false,
): Resolved {
	const choice = prefs[kind][language] ?? "auto";
	const ok = (id: ProviderId) =>
		usable(id, kind, language, keys, skipped, allowTest);
	let chosen: ProviderId = "browser";
	if (choice === "browser") chosen = "browser";
	else if (choice !== "auto" && ok(choice)) chosen = choice;
	else {
		const order = [
			...(allowTest ? (["fake"] as ProviderId[]) : []),
			...AUTO_ORDER[language],
		];
		chosen = order.find(ok) ?? "browser";
	}
	return {
		provider: chosen,
		voice: kind === "speak" ? voiceOf(chosen, language, prefs) : null,
	};
}

/** The chosen voice for a provider and language, or its first voice. Browser voices are the device's own. */
export function voiceOf(
	id: ProviderId,
	language: Language,
	prefs: VoicePrefs,
): string | null {
	if (id === "browser") return null;
	const list = voicesFor(id, language);
	const saved = prefs.voices[id]?.[language];
	if (saved && list.some((v) => v.id === saved)) return saved;
	return list[0]?.id ?? null;
}

/** Providers that can be offered for a kind and language (key or not), for the settings screen. */
export function candidates(
	kind: VoiceKind,
	language: Language,
	allowTest = false,
): ProviderId[] {
	return CATALOG.filter(
		(p) => (!p.testOnly || allowTest) && supports(p.id, kind, language),
	).map((p) => p.id);
}

/**
 * Whether Live can be used now (BBV-76): chosen, a Live provider with a key, and every chosen language one it
 * handles well, so a sentence is never answered in the wrong language. The reason is shown when it can't.
 */
export function liveReady(
	prefs: VoicePrefs,
	keys: KeyStatus,
	languages: Language[],
): { provider: ProviderId | null; reason: string | null } {
	const live = CATALOG.filter((p) => p.live);
	const keyed = live.filter((p) => hasKey(p.id, keys));
	if (!keyed.length)
		return { provider: null, reason: "Needs an OpenAI or Google Gemini key." };
	const fits = keyed.find((p) =>
		languages.every((l) => p.live?.languages.includes(l)),
	);
	if (!fits) {
		const names = keyed.map((p) => p.name).join(" and ");
		return {
			provider: null,
			reason: `${names} can't do Live in every language you chose; choose only languages it handles, or add a Google Gemini key.`,
		};
	}
	if (!prefs.live) return { provider: null, reason: "Off." };
	return { provider: fits.id, reason: null };
}
