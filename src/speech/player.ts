"use client";
// Plays paid-voice audio through one shared audio element. Some browsers (Safari, in-app browsers) only let
// a page make sound from inside a tap; a paid reply arrives after a network wait, outside it. So the element
// is unlocked on the first tap or key press and reused for every reply, and a blocked play is reported,
// never silently swallowed. It also remembers what the last spoken reply did, for Voice settings to show.
import { useSyncExternalStore } from "react";
import type { Language } from "@/domain/types";
import type { ProviderId } from "./catalog";
import type { VoiceErrorKind } from "./errors";

/** Why a reply was not heard from the provider that was meant to speak it. */
export type SpeakProblem = VoiceErrorKind | "blocked" | "no_browser_voice";

export type SpeakReport = {
	language: Language;
	/** The provider that was meant to speak. */
	meant: ProviderId;
	/** The provider that did speak, or null if nothing was heard. */
	spoke: ProviderId | null;
	/** What went wrong with the one meant, if anything. */
	problem: SpeakProblem | null;
	at: number;
};

let el: HTMLAudioElement | null = null;
let unlocked = false;
let report: SpeakReport | null = null;
const listeners = new Set<() => void>();

/** A tiny silent WAV, played once inside a tap to unlock the element. */
const SILENT =
	"data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YaAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

function element(): HTMLAudioElement {
	if (!el) {
		el = new Audio();
		el.preload = "auto";
	}
	return el;
}

/** Call from inside a tap or key press: from then on, replies can play without one. */
export function unlockAudio() {
	if (unlocked || typeof window === "undefined") return;
	const a = element();
	a.src = SILENT;
	a.play().then(
		() => {
			unlocked = true;
		},
		() => {},
	);
}

/** Unlock on the first tap or key press anywhere in the app. */
export function unlockOnFirstGesture() {
	if (typeof window === "undefined") return;
	const once = () => {
		unlockAudio();
		if (unlocked) {
			window.removeEventListener("pointerdown", once, true);
			window.removeEventListener("keydown", once, true);
		}
	};
	window.addEventListener("pointerdown", once, true);
	window.addEventListener("keydown", once, true);
}

let stopCurrent: (() => void) | null = null;

/**
 * Play one clip to the end. Resolves "played", "blocked" (the browser refused to play without a tap) or
 * "failed" (the audio could not be decoded).
 */
export function playClip(blob: Blob): Promise<"played" | "blocked" | "failed"> {
	stopClip();
	const a = element();
	const url = URL.createObjectURL(blob);
	return new Promise((resolve) => {
		let settled = false;
		const finish = (how: "played" | "blocked" | "failed") => {
			if (settled) return;
			settled = true;
			a.onended = null;
			a.onerror = null;
			stopCurrent = null;
			URL.revokeObjectURL(url);
			resolve(how);
		};
		stopCurrent = () => {
			a.pause();
			finish("played");
		};
		a.onended = () => finish("played");
		a.onerror = () => finish("failed");
		a.src = url;
		a.play().then(
			() => {
				unlocked = true;
			},
			(e: unknown) => {
				const name = (e as { name?: string })?.name;
				finish(name === "NotAllowedError" ? "blocked" : "failed");
			},
		);
	});
}

/** Stop the clip playing now, if any. */
export function stopClip() {
	stopCurrent?.();
}

export function setSpeakReport(r: Omit<SpeakReport, "at">) {
	report = { ...r, at: Date.now() };
	for (const l of listeners) l();
}

export function useSpeakReport(): SpeakReport | null {
	return useSyncExternalStore(
		(l) => {
			listeners.add(l);
			return () => listeners.delete(l);
		},
		() => report,
		() => null,
	);
}
