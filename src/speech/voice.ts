// The voice controller: one mic, four states (F17), shared by the mic button and the conversation.
// Ready → Listening → Understanding → Speaking → Ready. Tapping while speaking stops speech and listens.
import { useSyncExternalStore } from "react";
import type { Language } from "@/domain/types";
import type { ProviderId } from "./catalog";
import { chime } from "./chime";
import {
	BrowserSpeech,
	type SpeechEngine,
	type SpeechErrorKind,
} from "./engine";
import { GeminiLive } from "./gemini-live";
import { HybridSpeech } from "./hybrid";
import { type LiveEnd, LiveSession, type LiveTransport } from "./realtime";
import { headphonesInUse, openMic, watchForSpeech } from "./recorder";
import { getVoiceSettings, recordLive, setNotice } from "./settings";

export type MicState = "ready" | "listening" | "understanding" | "speaking";

export type VoiceSnapshot = {
	state: MicState;
	/** Words heard so far while listening. */
	interim: string;
	/** The last problem, shown until the next try. */
	error: SpeechErrorKind | null;
	/** Speaking rate: 1 normal, lower after "dheere bolo". */
	rate: number;
	/**
	 * Hands-free (task 31): it listens again after every answer, so nothing needs a tap or a look at the
	 * screen. Two silences in a row, "ruko", or a tap on the mic turn it off.
	 */
	handsFree: boolean;
	/** 0..1: how loud the microphone is while a paid provider records. */
	level: number;
	/** A Live voice-to-voice session is running (BBV-74). */
	live: boolean;
};

type FinalHandler = (text: string, confidence: number) => void;

let engine: SpeechEngine | null = null;
let snapshot: VoiceSnapshot = {
	state: "ready",
	interim: "",
	error: null,
	rate: 1,
	handsFree: false,
	level: 0,
	live: false,
};
/** Listens in a row that heard nothing, in hands-free mode. */
let silences = 0;
const HANDS_FREE_KEY = "bbv-hands-free";
const listeners = new Set<() => void>();
let stopListening: (() => void) | null = null;
let onFinal: FinalHandler | null = null;

function set(patch: Partial<VoiceSnapshot>) {
	snapshot = { ...snapshot, ...patch };
	for (const l of listeners) l();
}

/** The voice state now, outside React (the turn runner reads the speaking rate). */
export function getVoice(): VoiceSnapshot {
	return snapshot;
}

export function getEngine(): SpeechEngine {
	if (!engine) engine = new HybridSpeech(new BrowserSpeech());
	return engine;
}

/** Tests and the "type instead" fallback can swap the engine. */
export function setEngine(e: SpeechEngine) {
	engine = e;
}

/** Where final sentences go (the conversation registers itself here). */
export function onHeard(handler: FinalHandler | null) {
	onFinal = handler;
}

/** The language the user was last listened to in: barge-in listens in the same one. */
let listenLanguage: Language | null = null;
let stopWatching: (() => void) | null = null;

export function listen(language: Language) {
	listenLanguage = language;
	stopWatching?.();
	stopWatching = null;
	const e = getEngine();
	if (snapshot.state === "speaking") e.cancelSpeech();
	if (stopListening) return;
	set({ state: "listening", interim: "", error: null });
	chime("start");
	let heard = false;
	stopListening = e.listen(language, {
		onInterim: (text) => set({ interim: text }),
		onLevel: (level) => set({ level }),
		onFinal: (text, confidence) => {
			heard = true;
			chime("stop");
			set({ state: "understanding", interim: text });
			onFinal?.(text, confidence);
		},
		onError: (kind) => {
			if (kind !== "aborted") set({ error: kind });
		},
		onEnd: () => {
			stopListening = null;
			if (heard) {
				silences = 0;
				return;
			}
			set({ state: "ready", interim: "" });
			// Hands-free: one silence → listen once more; two → stop, so it never listens forever.
			if (snapshot.handsFree) {
				silences += 1;
				if (silences < 2) listen(language);
				else setHandsFree(false);
			}
		},
	});
}

export function setHandsFree(on: boolean) {
	silences = 0;
	set({ handsFree: on });
	try {
		localStorage.setItem(HANDS_FREE_KEY, on ? "1" : "0");
	} catch {
		// Private mode: the setting lasts for this visit.
	}
}

/** Restore the hands-free choice saved in this browser. */
export function loadHandsFree() {
	try {
		if (localStorage.getItem(HANDS_FREE_KEY) === "1") set({ handsFree: true });
	} catch {
		// Storage blocked: off.
	}
}

/** After an answer has been spoken: in hands-free mode, listen for the next sentence. */
export function afterReply(language: Language) {
	if (snapshot.handsFree && snapshot.state !== "listening") listen(language);
}

export function stop() {
	stopListening?.();
	stopListening = null;
	if (snapshot.state === "listening") set({ state: "ready", interim: "" });
}

// ── Live voice-to-voice (BBV-73–76) ─────────────────────────────────────────────────────────────────

type LiveConfig = { provider: ProviderId; languages: Language[] };
let liveConfig: LiveConfig | null = null;
let liveTurn: ((text: string) => Promise<string>) | null = null;
let session: LiveTransport | null = null;

/** Talk says whether Live can be used now (chosen, keyed, languages it handles). */
export function setLiveConfig(c: LiveConfig | null) {
	liveConfig = c;
	if (!c && session) stopLive();
}

/** Where a Live turn goes: our engine, which returns the reply to speak. */
export function onLiveTurn(
	handler: ((text: string) => Promise<string>) | null,
) {
	liveTurn = handler;
}

const LIVE_END: Partial<Record<LiveEnd, string>> = {
	limit: "Live reached its time limit and ended; tap the mic to talk as usual.",
	bad_key:
		"Live couldn't start: the key wasn't accepted. Using the normal voice.",
	no_credit: "Live couldn't continue: no credit left. Using the normal voice.",
	rate_limited: "Live is busy right now. Using the normal voice.",
	unreachable: "Live lost its connection. Using the normal voice.",
	unsupported_language:
		"Live doesn't speak this language. Using the normal voice.",
	not_configured:
		"Live needs an OpenAI or Google Gemini key. Using the normal voice.",
	other: "Live stopped unexpectedly. Using the normal voice.",
};

export async function startLive() {
	if (!liveConfig || session) return;
	stopSpeaking();
	const c = liveConfig;
	const Session = c.provider === "gemini" ? GeminiLive : LiveSession;
	const s = new Session({
		onTurn: async (text) => (liveTurn ? liveTurn(text) : ""),
		onHeard: (text) => set({ interim: text }),
		onState: (state) => set({ state }),
		onEnd: (why, _turns, seconds) => {
			session = null;
			recordLive(c.provider, seconds);
			set({ live: false, state: "ready", interim: "" });
			const note = LIVE_END[why];
			if (note) setNotice(note);
		},
	});
	session = s;
	set({ live: true, state: "listening", interim: "", error: null });
	chime("start");
	await s.start(
		c.provider,
		c.languages,
		getVoiceSettings().prefs.liveMaxMinutes,
	);
}

export function stopLive() {
	session?.stop();
}

/** The mic button: start, stop, or interrupt speech and listen (barge-in). With Live on, it starts or ends Live. */
export function toggle(language: Language) {
	if (snapshot.live) return stopLive();
	if (liveConfig) {
		void startLive();
		return;
	}
	if (snapshot.state === "listening") {
		// A tap while hands-free is listening means "enough": stop and leave hands-free.
		if (snapshot.handsFree) setHandsFree(false);
		stop();
	} else listen(language);
}

export async function speak(text: string, language: Language) {
	const e = getEngine();
	set({ state: "speaking", interim: "" });
	void startBargeIn(language);
	await e.speak(text, language, snapshot.rate);
	stopWatching?.();
	stopWatching = null;
	if (snapshot.state === "speaking") set({ state: "ready" });
}

/** Barge-in (BBV-69): while a reply plays, starting to speak stops it and listens. Off unless chosen. */
async function startBargeIn(language: Language) {
	const mode = getVoiceSettings().prefs.bargeIn;
	if (mode === "off" || typeof navigator === "undefined") return;
	if (mode === "headphones" && !(await headphonesInUse())) return;
	let stream: MediaStream;
	try {
		stream = await openMic();
	} catch {
		return;
	}
	if (snapshot.state !== "speaking") {
		for (const t of stream.getTracks()) t.stop();
		return;
	}
	stopWatching = watchForSpeech(stream, () => {
		stopWatching = null;
		stopSpeaking();
		listen(listenLanguage ?? language);
	});
}

export function stopSpeaking() {
	stopWatching?.();
	stopWatching = null;
	getEngine().cancelSpeech();
	if (snapshot.state === "speaking") set({ state: "ready" });
}

/** Back to ready without speaking (e.g. when a reply is shown as text only). */
export function done() {
	if (snapshot.state !== "listening") set({ state: "ready", interim: "" });
}

export function setRate(rate: number) {
	set({ rate: Math.max(0.6, Math.min(1.2, rate)) });
}

export function clearError() {
	set({ error: null });
}

function subscribe(l: () => void) {
	listeners.add(l);
	return () => listeners.delete(l);
}

const SERVER: VoiceSnapshot = {
	state: "ready",
	interim: "",
	error: null,
	rate: 1,
	handsFree: false,
	level: 0,
	live: false,
};

export function useVoice(): VoiceSnapshot {
	return useSyncExternalStore(
		subscribe,
		() => snapshot,
		() => SERVER,
	);
}
