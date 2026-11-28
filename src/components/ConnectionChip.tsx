"use client";
// "Sample data · Bid platform not connected": where the tenders come from (task 27).
import { useEffect, useState } from "react";
import type { Connection } from "@/data/source";

export function ConnectionChip() {
	const [c, setC] = useState<Connection | null>(null);
	useEffect(() => {
		let live = true;
		fetch("/api/connection")
			.then((r) => (r.ok ? r.json() : null))
			.then((data: Connection | null) => live && setC(data))
			.catch(() => {});
		return () => {
			live = false;
		};
	}, []);
	return (
		<span
			className="hidden items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs text-muted sm:inline-flex"
			title={c?.message ?? "Using sample data"}
		>
			<span aria-hidden className="size-1.5 rounded-full bg-warn" />
			Sample data
			<span className="hidden xl:inline">
				·{" "}
				{c?.configured
					? "Bid platform set, not in use"
					: "Bid platform not connected"}
			</span>
		</span>
	);
}
