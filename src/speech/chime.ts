"use client";
// Start and stop sounds for the mic, as on a phone assistant: a short rising note when it starts listening
// and a falling one when it has heard you, with a light tap of vibration on phones. So you know it is
// listening without looking at the screen. Can be turned off in Voice settings.
import { useSyncExternalStore } from "react";

const KEY = "bbv-sounds";
const listeners = new Set<() => void>();
let ctx: AudioContext | null = null;

function read(): boolean {
	try {
		return localStorage.getItem(KEY) !== "off";
	} catch {
		return true;
	}
}

export function soundsOn(): boolean {
	return typeof window !== "undefined" && read();
}

export function setSounds(on: boolean) {
	try {
		localStorage.setItem(KEY, on ? "on" : "off");
	} catch {}
	for (const l of listeners) l();
}

export function useSounds(): boolean {
	return useSyncExternalStore(
		(l) => {
			listeners.add(l);
			return () => listeners.delete(l);
		},
		read,
		() => true,
	);
}

function tone(from: number, to: number) {
	const AC =
		window.AudioContext ??
		(window as unknown as { webkitAudioContext?: typeof AudioContext })
			.webkitAudioContext;
	if (!AC) return;
	ctx ??= new AC();
	if (ctx.state === "suspended") void ctx.resume();
	const t = ctx.currentTime;
	const osc = ctx.createOscillator();
	const gain = ctx.createGain();
	osc.type = "sine";
	osc.frequency.setValueAtTime(from, t);
	osc.frequency.exponentialRampToValueAtTime(to, t + 0.12);
	gain.gain.setValueAtTime(0.0001, t);
	gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
	gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
	osc.connect(gain).connect(ctx.destination);
	osc.start(t);
	osc.stop(t + 0.18);
}

/** Played when the mic starts listening ("start") and when it has heard you ("stop"). */
export function chime(kind: "start" | "stop") {
	if (!soundsOn()) return;
	try {
		if (kind === "start") tone(660, 990);
		else tone(880, 590);
		navigator.vibrate?.(kind === "start" ? 12 : 8);
	} catch {
		// Sound is a courtesy; never let it stop the mic.
	}
}
