// The conversation shown on Talk: what you said and what it answered. Kept for this visit only.
import { useSyncExternalStore } from "react";
import type { ActivitySource, Language } from "@/domain/types";
import type { SampleKey } from "@/language/samples";

export type Message = {
	id: string;
	who: "you" | "app";
	text: string;
	language: Language;
	source?: ActivitySource;
	tenders: string[];
	suggest: SampleKey[];
	/** A change read back and waiting for yes / no. */
	confirm?: boolean;
	/** Free answers offered as buttons (reasons). */
	choices?: string[];
	/** Shorter text for the bubble when cards carry the details. */
	display?: string | null;
	/** Number of the first card. */
	numberFrom?: number | null;
	at: string;
};

let messages: Message[] = [];
const listeners = new Set<() => void>();
let n = 0;

export function addMessage(m: Omit<Message, "id" | "at">): Message {
	n += 1;
	const full: Message = { ...m, id: `m${n}`, at: new Date().toISOString() };
	messages = [...messages, full];
	for (const l of listeners) l();
	return full;
}

/** How many messages there are now, outside React (the voice sheet notes where its turns begin). */
export function messageCount(): number {
	return messages.length;
}

export function clearMessages() {
	messages = [];
	for (const l of listeners) l();
}

function subscribe(l: () => void) {
	listeners.add(l);
	return () => listeners.delete(l);
}

const EMPTY: Message[] = [];

export function useMessages(): Message[] {
	return useSyncExternalStore(
		subscribe,
		() => messages,
		() => EMPTY,
	);
}
