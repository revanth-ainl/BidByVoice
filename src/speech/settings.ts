"use client";
// Voice settings in the browser (BBV-52, 58–62, 70): the choice per language, which keys are set (from the
// server: booleans only), providers being left out after a failure, Test results, usage and the one-line
// notice. One store, read by the Voice screen and by the speech engine through the same resolver.
import { useSyncExternalStore } from "react";
import type { Language } from "@/domain/types";
import {
	type KeyFamily,
	type ProviderId,
	provider,
	type VoiceKind,
} from "./catalog";
import { SKIP_MS, type VoiceErrorKind } from "./errors";
import { playClip } from "./player";
import {
	type Choice,
	DEFAULT_PREFS,
	type KeyStatus,
	type Resolved,
	resolve,
	type VoicePrefs,
	voiceOf,
} from "./resolve";

export type Health = {
	result: VoiceErrorKind | "ok";
	at: number;
	ms?: number;
	/** For a speaking test: whether the sample was heard here. */
	played?: "played" | "blocked" | "failed";
};

/** What a speaking test says, in each language. */
const TEST_LINE: Record<Language, string> = {
	hi: "नमस्ते, यह BidByVoice की आवाज़ है।",
	te: "నమస్తే, ఇది BidByVoice గొంతు.",
	kn: "ನಮಸ್ಕಾರ, ಇದು BidByVoice ಧ್ವನಿ.",
	en: "Hello, this is the BidByVoice voice.",
};

export type Usage = { seconds: number; chars: number; liveSeconds?: number };

export type VoiceSettings = {
	prefs: VoicePrefs;
	keys: KeyStatus;
	/** The server offers the test provider (VOICE_FAKE=1). */
	fake: boolean;
	loaded: boolean;
	/** Last Test or live result per provider and kind. */
	health: Partial<Record<string, Health>>;
	usage: Partial<Record<ProviderId, Usage>>;
	/** A one-line note about a paid voice falling back (BBV-62); null when all is well. */
	notice: string | null;
};

const PREFS_KEY = "bbv-voice-prefs";
const USAGE_KEY = "bbv-voice-usage";
const SKIP_KEY = "bbv-voice-skips";

let state: VoiceSettings = {
	prefs: DEFAULT_PREFS,
	keys: {},
	fake: false,
	loaded: false,
	health: {},
	usage: {},
	notice: null,
};
/** provider:kind or provider:kind:language → until (ms) and why. */
let skips: Record<string, { until: number; kind: VoiceErrorKind }> = {};
const listeners = new Set<() => void>();

function emit(patch: Partial<VoiceSettings>) {
	state = { ...state, ...patch };
	for (const l of listeners) l();
}

function read<T>(key: string, fallback: T, store = () => localStorage): T {
	try {
		const raw = store().getItem(key);
		return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
	} catch {
		return fallback;
	}
}

function write(key: string, value: unknown, store = () => localStorage) {
	try {
		store().setItem(key, JSON.stringify(value));
	} catch {
		// Storage blocked: the choice lasts for this visit.
	}
}

export function getVoiceSettings(): VoiceSettings {
	return state;
}

let loading: Promise<void> | null = null;

/** Read saved choices and ask the server which keys are set. Safe to call many times. */
export function loadVoiceSettings(): Promise<void> {
	if (loading) return loading;
	const prefs = read<VoicePrefs>(PREFS_KEY, DEFAULT_PREFS);
	const usage = read<VoiceSettings["usage"]>(USAGE_KEY, {});
	skips = read<typeof skips>(SKIP_KEY, {}, () => sessionStorage);
	emit({ prefs, usage });
	loading = fetch("/api/voice/status", { cache: "no-store" })
		.then((r) => (r.ok ? r.json() : null))
		.then((d: { keys: KeyStatus; fake: boolean } | null) =>
			emit({ keys: d?.keys ?? {}, fake: Boolean(d?.fake), loaded: true }),
		)
		.catch(() => emit({ loaded: true }));
	return loading;
}

function savePrefs(prefs: VoicePrefs) {
	write(PREFS_KEY, prefs);
	emit({ prefs });
}

export function setChoice(kind: VoiceKind, language: Language, choice: Choice) {
	const p = state.prefs;
	savePrefs({ ...p, [kind]: { ...p[kind], [language]: choice } });
}

export function setVoiceChoice(
	id: ProviderId,
	language: Language,
	voice: string,
) {
	const p = state.prefs;
	savePrefs({
		...p,
		voices: { ...p.voices, [id]: { ...p.voices[id], [language]: voice } },
	});
}

export function setBargeIn(mode: VoicePrefs["bargeIn"]) {
	savePrefs({ ...state.prefs, bargeIn: mode });
}

export function setLive(on: boolean) {
	savePrefs({ ...state.prefs, live: on });
}

export function setLiveMaxMinutes(minutes: number) {
	savePrefs({
		...state.prefs,
		liveMaxMinutes: Math.max(1, Math.min(60, Math.round(minutes) || 10)),
	});
}

/** Count Live minutes (BBV-76). */
export function recordLive(id: ProviderId, seconds: number) {
	const u = state.usage[id] ?? { seconds: 0, chars: 0 };
	const usage = {
		...state.usage,
		[id]: { ...u, liveSeconds: (u.liveSeconds ?? 0) + seconds },
	};
	write(USAGE_KEY, usage);
	emit({ usage });
}

/** Say something about voice in the one-line notice (e.g. why Live stopped). */
export function setNotice(text: string | null) {
	emit({ notice: text });
}

export function setSoftLimit(id: ProviderId, limit: number | null) {
	const softLimit = { ...state.prefs.softLimit };
	if (limit && limit > 0) softLimit[id] = limit;
	else delete softLimit[id];
	savePrefs({ ...state.prefs, softLimit });
}

function clearProvider(family: KeyFamily) {
	for (const k of Object.keys(skips))
		if (provider(k.split(":")[0] as ProviderId).keyFamily === family)
			delete skips[k];
	write(SKIP_KEY, skips, () => sessionStorage);
	const health = { ...state.health };
	for (const k of Object.keys(health))
		if (provider(k.split(":")[0] as ProviderId).keyFamily === family)
			delete health[k];
	emit({ health, notice: null });
}

export type KeySaveResult = "saved" | "key_format" | "region_format" | "failed";

export async function saveKey(
	family: KeyFamily,
	key: string,
	region?: string | null,
): Promise<KeySaveResult> {
	const res = await fetch("/api/voice/keys", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ family, key, region: region ?? null }),
	}).catch(() => null);
	if (!res) return "failed";
	const data = (await res.json().catch(() => null)) as {
		keys?: KeyStatus;
		error?: string;
	} | null;
	if (!res.ok)
		return data?.error === "key_format" || data?.error === "region_format"
			? data.error
			: "failed";
	clearProvider(family);
	emit({ keys: data?.keys ?? state.keys });
	return "saved";
}

export async function removeKey(family: KeyFamily): Promise<boolean> {
	const res = await fetch(`/api/voice/keys?family=${family}`, {
		method: "DELETE",
	}).catch(() => null);
	if (!res?.ok) return false;
	const data = (await res.json().catch(() => null)) as {
		keys?: KeyStatus;
	} | null;
	clearProvider(family);
	emit({ keys: data?.keys ?? state.keys });
	return true;
}

/** The Test button (BBV-60). */
async function testListening(
	id: ProviderId,
	language: Language,
): Promise<Health> {
	const res = await fetch("/api/voice/test", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ provider: id, kind: "listen", language }),
	}).catch(() => null);
	const data = (await res?.json().catch(() => null)) as {
		result?: Health["result"];
		ms?: number;
	} | null;
	return {
		result: data?.result ?? "unreachable",
		at: Date.now(),
		ms: data?.ms,
	};
}

/** A speaking test makes a real sample with the chosen voice and plays it, so "Working" means heard. */
async function testSpeaking(
	id: ProviderId,
	language: Language,
): Promise<Health> {
	const text = TEST_LINE[language];
	const started = Date.now();
	const res = await fetch("/api/speech/synthesize", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			provider: id,
			language,
			text,
			voice: voiceOf(id, language, state.prefs) ?? "",
			rate: 1,
		}),
	}).catch(() => null);
	const ms = Date.now() - started;
	if (!res?.ok) {
		const d = (await res?.json().catch(() => null)) as {
			error?: VoiceErrorKind;
		} | null;
		return { result: d?.error ?? "unreachable", at: Date.now(), ms };
	}
	recordUsage(id, 0, text.length);
	const played = await playClip(await res.blob());
	return { result: "ok", at: Date.now(), ms, played };
}

export async function testProvider(
	id: ProviderId,
	kind: VoiceKind,
	language: Language,
): Promise<Health> {
	const h =
		kind === "speak"
			? await testSpeaking(id, language)
			: await testListening(id, language);
	emit({ health: { ...state.health, [`${id}:${kind}`]: h } });
	if (h.result === "ok") {
		for (const k of Object.keys(skips))
			if (k.startsWith(`${id}:${kind}`)) delete skips[k];
		write(SKIP_KEY, skips, () => sessionStorage);
		emit({ notice: null });
	}
	return h;
}

function skipKey(
	id: ProviderId,
	kind: VoiceKind,
	language: Language,
	why: VoiceErrorKind,
) {
	return why === "unsupported_language"
		? `${id}:${kind}:${language}`
		: `${id}:${kind}`;
}

export function isSkipped(
	id: ProviderId,
	kind: VoiceKind,
	language: Language,
): boolean {
	const now = Date.now();
	for (const k of [`${id}:${kind}`, `${id}:${kind}:${language}`]) {
		const s = skips[k];
		if (s && s.until > now) return true;
	}
	return overLimit(id);
}

const NOTICE: Partial<Record<VoiceErrorKind, string>> = {
	bad_key: "doesn't accept the key",
	no_credit: "has no credit left",
	rate_limited: "is busy (too many requests)",
	unreachable: "isn't reachable",
	unsupported_language: "doesn't support this language",
	not_configured: "has no key set",
	other: "had a problem",
};

/** A paid provider failed: leave it out for a while, record it, and say so once (BBV-61, 62). */
export function markFailure(
	id: ProviderId,
	kind: VoiceKind,
	language: Language,
	why: VoiceErrorKind,
) {
	const ms = SKIP_MS[why];
	if (ms > 0) {
		skips[skipKey(id, kind, language, why)] = {
			until: Date.now() + ms,
			kind: why,
		};
		write(SKIP_KEY, skips, () => sessionStorage);
	}
	const health = {
		...state.health,
		[`${id}:${kind}`]: { result: why, at: Date.now() },
	};
	// Say what is used instead: the next provider the resolver picks now, often the browser.
	const next = current(kind, language).provider;
	const using = next === "browser" ? "the browser voice" : provider(next).name;
	const what = NOTICE[why];
	const notice = what
		? `${provider(id).name} ${what}; using ${using} for now.`
		: state.notice;
	emit({ health, notice });
}

export function clearNotice() {
	emit({ notice: null });
}

/** Count what a paid provider was used for (BBV-70). */
export function recordUsage(id: ProviderId, seconds: number, chars: number) {
	if (id === "browser") return;
	const u = state.usage[id] ?? { seconds: 0, chars: 0 };
	const usage = {
		...state.usage,
		[id]: { seconds: u.seconds + seconds, chars: u.chars + chars },
	};
	write(USAGE_KEY, usage);
	const was = overLimit(id);
	emit({ usage });
	if (!was && overLimit(id))
		emit({
			notice: `${provider(id).name} reached its spending limit; using the browser voice.`,
		});
}

export function resetUsage() {
	write(USAGE_KEY, {});
	emit({ usage: {} });
}

/** Estimated spend so far for a provider, in its currency. */
export function spend(id: ProviderId, usage = state.usage): number {
	const u = usage[id];
	const p = provider(id).price;
	if (!u || !p) return 0;
	return (
		(u.seconds / 60) * (p.listenPerMin ?? 0) +
		(u.chars / 1000) * (p.speakPer1k ?? 0) +
		((u.liveSeconds ?? 0) / 60) * (p.livePerMin ?? 0)
	);
}

function overLimit(id: ProviderId): boolean {
	const limit = state.prefs.softLimit[id];
	return Boolean(limit && spend(id) >= limit);
}

/** The provider (and voice) to use now: the same resolver as the Voice screen. */
export function current(kind: VoiceKind, language: Language): Resolved {
	return resolve(
		kind,
		language,
		state.prefs,
		state.keys,
		isSkipped,
		state.fake,
	);
}

function subscribe(l: () => void) {
	listeners.add(l);
	return () => listeners.delete(l);
}

const SERVER: VoiceSettings = {
	prefs: DEFAULT_PREFS,
	keys: {},
	fake: false,
	loaded: false,
	health: {},
	usage: {},
	notice: null,
};

export function useVoiceSettings(): VoiceSettings {
	return useSyncExternalStore(
		subscribe,
		() => state,
		() => SERVER,
	);
}
