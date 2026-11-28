// The voice controller: one mic, four states (F17), shared by the mic button and the conversation.
// Ready → Listening → Understanding → Speaking → Ready. Tapping while speaking stops speech and listens.
import { useSyncExternalStore } from "react";
import type { Language } from "@/domain/types";
import {
	BrowserSpeech,
	type SpeechEngine,
	type SpeechErrorKind,
} from "./engine";

export type MicState = "ready" | "listening" | "understanding" | "speaking";

export type VoiceSnapshot = {
	state: MicState;
	/** Words heard so far while listening. */
	interim: string;
	/** The last problem, shown until the next try. */
	error: SpeechErrorKind | null;
	/** Speaking rate: 1 normal, lower after "dheere bolo". */
	rate: number;
};

type FinalHandler = (text: string, confidence: number) => void;

let engine: SpeechEngine | null = null;
let snapshot: VoiceSnapshot = {
	state: "ready",
	interim: "",
	error: null,
	rate: 1,
};
const listeners = new Set<() => void>();
let stopListening: (() => void) | null = null;
let onFinal: FinalHandler | null = null;

function set(patch: Partial<VoiceSnapshot>) {
	snapshot = { ...snapshot, ...patch };
	for (const l of listeners) l();
}

export function getEngine(): SpeechEngine {
	if (!engine) engine = new BrowserSpeech();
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

export function listen(language: Language) {
	const e = getEngine();
	if (snapshot.state === "speaking") e.cancelSpeech();
	if (stopListening) return;
	set({ state: "listening", interim: "", error: null });
	let heard = false;
	stopListening = e.listen(language, {
		onInterim: (text) => set({ interim: text }),
		onFinal: (text, confidence) => {
			heard = true;
			set({ state: "understanding", interim: text });
			onFinal?.(text, confidence);
		},
		onError: (kind) => {
			if (kind !== "aborted") set({ error: kind });
		},
		onEnd: () => {
			stopListening = null;
			if (!heard) set({ state: "ready", interim: "" });
		},
	});
}

export function stop() {
	stopListening?.();
	stopListening = null;
	if (snapshot.state === "listening") set({ state: "ready", interim: "" });
}

/** The mic button: start, stop, or interrupt speech and listen (barge-in). */
export function toggle(language: Language) {
	if (snapshot.state === "listening") stop();
	else listen(language);
}

export async function speak(text: string, language: Language) {
	const e = getEngine();
	set({ state: "speaking", interim: "" });
	await e.speak(text, language, snapshot.rate);
	if (snapshot.state === "speaking") set({ state: "ready" });
}

export function stopSpeaking() {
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
};

export function useVoice(): VoiceSnapshot {
	return useSyncExternalStore(
		subscribe,
		() => snapshot,
		() => SERVER,
	);
}
