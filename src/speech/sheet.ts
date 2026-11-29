"use client";
// Whether the voice sheet (listening in place, on any screen) is open. A tiny store so the floating mic, the
// tab-bar mic, the tender panel and the sheet itself agree.
import { useSyncExternalStore } from "react";
import { messageCount } from "@/conversation/messages";

let open = false;
/** The first message of this sheet: what was said before it opened stays on Talk. */
let from = 0;
const listeners = new Set<() => void>();

export function setSheetOpen(next: boolean) {
	if (open === next) return;
	open = next;
	if (next) from = messageCount();
	for (const l of listeners) l();
}

export function useSheetOpen(): boolean {
	return useSyncExternalStore(
		(l) => {
			listeners.add(l);
			return () => listeners.delete(l);
		},
		() => open,
		() => false,
	);
}

/** Index of the first message shown in the sheet. */
export function sheetFrom(): number {
	return from;
}
