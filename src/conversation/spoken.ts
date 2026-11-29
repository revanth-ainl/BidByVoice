"use client";
// Whether this browser has spoken to BidByVoice yet. Until it has, Talk opens with a card that shows how:
// tap, allow the microphone once, and say the first sentence. Dismissing the card counts as done.
import { useSyncExternalStore } from "react";

const KEY = "bbv-has-spoken";
const listeners = new Set<() => void>();

function read(): boolean {
	try {
		return localStorage.getItem(KEY) === "1";
	} catch {
		return true;
	}
}

export function markSpoken() {
	try {
		if (localStorage.getItem(KEY) === "1") return;
		localStorage.setItem(KEY, "1");
	} catch {
		return;
	}
	for (const l of listeners) l();
}

export function useHasSpoken(): boolean {
	return useSyncExternalStore(
		(l) => {
			listeners.add(l);
			return () => listeners.delete(l);
		},
		read,
		// On the server, assume yes so the card never flashes before the browser says otherwise.
		() => true,
	);
}
