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
			className="hidden items-center rounded-md bg-fill px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted sm:inline-flex"
			title={c?.message ?? "Bid platform not connected; using sample data."}
		>
			Sample data
		</span>
	);
}
