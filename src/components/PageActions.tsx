"use client";
// A screen's own buttons, shown at the right of the top bar beside its title (as in Linear or Stripe).
import { type ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";

export const PAGE_ACTIONS_ID = "page-actions";

export function PageActions({ children }: { children: ReactNode }) {
	const [target, setTarget] = useState<HTMLElement | null>(null);
	useEffect(() => setTarget(document.getElementById(PAGE_ACTIONS_ID)), []);
	return target ? createPortal(children, target) : null;
}
