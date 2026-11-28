"use client";
// The Tenders screen: tabs by relevance and status, filter chips set by voice, rows, and a details panel.
// It follows the shared filter, so what is read out on Talk is what is listed here.
import { LayoutGroup, motion } from "motion/react";
import { useCallback, useMemo, useState } from "react";
import {
	applyFilter,
	counts,
	DEFAULT_FILTER,
	type TenderFilter,
} from "@/domain/filters";
import { inrShort } from "@/domain/format";
import type { ScoredTender } from "@/domain/types";
import { setFilter, useDemoSelect, useScored } from "@/state/store";
import { IconMic, IconX } from "../icons";
import { Badge, ButtonLink, Card, cx } from "../ui";
import {
	BandChip,
	BidChip,
	ClosesCell,
	Flags,
	filterChips,
	MatchBar,
	sourceLine,
} from "./parts";
import { TenderDrawer } from "./TenderDrawer";

type TabKey = "matched" | "related" | "low" | "kept" | "not_for_us";

const TABS: Array<{ key: TabKey; label: string }> = [
	{ key: "matched", label: "Matched" },
	{ key: "related", label: "Related" },
	{ key: "low", label: "Low" },
	{ key: "kept", label: "Our tenders" },
	{ key: "not_for_us", label: "Not for us" },
];

function tabOf(f: TenderFilter): TabKey | null {
	if (f.view === "kept") return "kept";
	if (f.view === "not_for_us") return "not_for_us";
	if (f.view === "active" && f.bands.length === 1) return f.bands[0];
	return null;
}

function tabFilter(f: TenderFilter, key: TabKey): TenderFilter {
	if (key === "kept" || key === "not_for_us")
		return { ...f, view: key, bands: [] };
	return { ...f, view: "active", bands: [key] };
}

function Row({
	t,
	onOpen,
}: {
	t: ScoredTender;
	onOpen: (t: ScoredTender) => void;
}) {
	return (
		<motion.li
			layout
			initial={{ opacity: 0, y: 6 }}
			animate={{ opacity: 1, y: 0 }}
			exit={{ opacity: 0 }}
			transition={{ duration: 0.18 }}
		>
			<button
				type="button"
				onClick={() => onOpen(t)}
				className="grid w-full gap-3 rounded-2xl border border-border bg-card p-4 text-left transition-colors hover:border-voice/50 hover:bg-surface md:grid-cols-[7rem_minmax(0,1fr)_6.5rem_6rem_6.5rem] md:items-center"
			>
				<span className="flex items-center gap-2 md:flex-col md:items-start">
					<MatchBar score={t.score} band={t.band} />
					{t.bid ? <BidChip t={t} /> : <BandChip band={t.band} />}
				</span>
				<span className="min-w-0">
					<span className="flex items-center gap-2">
						{t.status === "new" && (
							<span
								className="size-2 shrink-0 rounded-full bg-voice-solid"
								title="New"
							>
								<span className="sr-only">New</span>
							</span>
						)}
						<span className="truncate font-medium">{t.title}</span>
					</span>
					<span className="mt-0.5 block truncate text-sm text-muted">
						{sourceLine(t)}
					</span>
					{t.flags.length > 0 && (
						<span className="mt-1.5 block">
							<Flags flags={t.flags} />
						</span>
					)}
				</span>
				{/* On phones the three figures sit side by side under the title; on wide screens they are columns. */}
				<span className="grid grid-cols-3 gap-3 border-t border-border pt-3 text-sm md:contents md:border-0 md:pt-0">
					<span className="flex flex-col">
						<span className="text-xs text-muted md:hidden">Value</span>
						<span className="font-medium tabular-nums">
							{inrShort(t.value)}
						</span>
					</span>
					<span className="flex flex-col">
						<span className="text-xs text-muted md:hidden">EMD</span>
						<span className="tabular-nums">{inrShort(t.emd)}</span>
					</span>
					<span className="flex flex-col">
						<span className="text-xs text-muted md:hidden">Closes</span>
						<ClosesCell t={t} />
					</span>
				</span>
			</button>
		</motion.li>
	);
}

export function TendersView() {
	const scored = useScored();
	const filter = useDemoSelect((s) => s.filter);
	const [openId, setOpenId] = useState<string | null>(null);

	const list = useMemo(
		() => (scored && filter ? applyFilter(scored, filter) : []),
		[scored, filter],
	);
	const tally = useMemo(() => (scored ? counts(scored) : null), [scored]);
	const open = useMemo(
		() => scored?.find((t) => t.id === openId) ?? null,
		[scored, openId],
	);
	const onClose = useCallback(() => setOpenId(null), []);

	if (!scored || !filter || !tally) {
		return (
			<div className="space-y-3" aria-busy="true">
				{[0, 1, 2, 3].map((i) => (
					<div
						key={i}
						className="h-20 animate-pulse rounded-2xl border border-border bg-card"
					/>
				))}
			</div>
		);
	}

	const activeTab = tabOf(filter);
	const chips = filterChips(filter);

	return (
		<div>
			<div className="flex flex-wrap items-end justify-between gap-4">
				<div>
					<h1 className="text-2xl font-semibold tracking-tight">Tenders</h1>
					<p className="mt-1 text-sm text-muted">
						Found for your company and scored against your profile.{" "}
						{tally.new > 0 && (
							<span className="text-ink">
								{tally.new} new matched tender{tally.new === 1 ? "" : "s"}.
							</span>
						)}
					</p>
				</div>
				<ButtonLink href="/talk" variant="voice" size="md">
					<IconMic className="size-4" />
					Ask by voice
				</ButtonLink>
			</div>

			<LayoutGroup>
				<div
					role="tablist"
					aria-label="Tender lists"
					className="mt-6 flex gap-1 overflow-x-auto rounded-2xl border border-border bg-card p-1"
				>
					{TABS.map((tab) => {
						const selected = activeTab === tab.key;
						return (
							<button
								key={tab.key}
								type="button"
								role="tab"
								aria-selected={selected}
								onClick={() => setFilter((f) => tabFilter(f, tab.key))}
								className={cx(
									"relative flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium",
									selected ? "text-ink" : "text-muted hover:text-ink",
								)}
							>
								{selected && (
									<motion.span
										layoutId="tab-pill"
										className="absolute inset-0 rounded-xl bg-surface ring-1 ring-border"
										transition={{ type: "spring", stiffness: 500, damping: 40 }}
									/>
								)}
								<span className="relative">{tab.label}</span>
								<span className="relative rounded-full bg-neutral-soft px-1.5 text-xs tabular-nums">
									{tally[tab.key]}
								</span>
							</button>
						);
					})}
				</div>
			</LayoutGroup>

			{chips.length > 0 && (
				<div className="mt-4 flex flex-wrap items-center gap-2">
					<span className="text-xs text-muted">Filtered by voice:</span>
					{chips.map((c) => (
						<Badge key={c.key} tone="violet" className="py-1">
							{c.label}
						</Badge>
					))}
					<button
						type="button"
						onClick={() =>
							setFilter((f) => ({
								...DEFAULT_FILTER,
								view: f.view,
								bands: f.bands,
							}))
						}
						className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-muted hover:bg-surface hover:text-ink"
					>
						<IconX className="size-3.5" /> Clear filters
					</button>
				</div>
			)}

			<div
				className="mt-4 hidden px-4 text-xs font-medium text-muted md:grid md:grid-cols-[7rem_minmax(0,1fr)_6.5rem_6rem_6.5rem] md:gap-3"
				aria-hidden
			>
				<span>Match</span>
				<span>Tender</span>
				<span>Value</span>
				<span>EMD</span>
				<span>Closes</span>
			</div>

			{list.length === 0 ? (
				<Card className="mt-3 p-10 text-center">
					<p className="font-medium">Nothing here</p>
					<p className="mt-1 text-sm text-muted">
						{chips.length
							? "No tender fits these filters. Say “filter hatao” or clear them."
							: activeTab === "kept"
								? "Kept tenders appear here. Say “Isko rakh lo” about a matched tender."
								: activeTab === "not_for_us"
									? "Tenders you set aside appear here, with the reason."
									: "No tenders in this list yet. Say “Naye tender dhoondo”."}
					</p>
				</Card>
			) : (
				<ul className="mt-2 space-y-2">
					{list.map((t) => (
						<Row key={t.id} t={t} onOpen={(x) => setOpenId(x.id)} />
					))}
				</ul>
			)}

			<TenderDrawer tender={open} onClose={onClose} />
		</div>
	);
}
