"use client";
// Whether the voice sheet (listening in place, on any screen) is open. A tiny store so the floating mic, the
// tab-bar mic, the tender panel and the sheet itself agree.
import { useSyncExternalStore } from "react";

let open = false;
const listeners = new Set<() => void>();

export function setSheetOpen(next: boolean) {
	if (open === next) return;
	open = next;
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
