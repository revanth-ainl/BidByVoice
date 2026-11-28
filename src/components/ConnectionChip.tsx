"use client";
// Where the tenders come from (task 27): "Sample data" while the bid platform is not connected.
import { useEffect, useState } from "react";
import type { Connection } from "@/data/source";
import { cx } from "./ui";

export function ConnectionChip({ className }: { className?: string }) {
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
	const connected = Boolean(c?.connected);
	return (
		<span
			className={cx("inline-flex items-center gap-1.5", className)}
			title={c?.message ?? "Bid platform not connected; using sample data."}
		>
			<span
				aria-hidden
				className={cx(
					"size-1.5 rounded-full",
					connected ? "bg-success" : "bg-warn",
				)}
			/>
			{connected ? "Bid platform" : "Sample data"}
		</span>
	);
}
