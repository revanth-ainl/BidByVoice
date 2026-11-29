"use client";
// The Tenders screen: a summary row, then one clean list under a segmented control, with search, and a
// details panel.
// It follows the shared filter, so what is read out on Talk is what is listed here.
import { LayoutGroup, motion } from "motion/react";
import { useCallback, useMemo, useState } from "react";
import { sampleText } from "@/conversation/engine";
import {
	applyFilter,
	counts,
	DEFAULT_FILTER,
	NATURAL_ORDER,
	type Order,
	type Sort,
	type TenderFilter,
} from "@/domain/filters";
import { daysLeftText, inrShort, isUrgent, shortDate } from "@/domain/format";
import { todayFigures } from "@/domain/today";
import type { ScoredTender } from "@/domain/types";
import { setFilter, useDemoSelect, useScored } from "@/state/store";
import {
	IconChevronDown,
	IconChevronRight,
	IconMic,
	IconSearch,
	IconX,
} from "../icons";
import { DeadlineStrip } from "../talk/DeadlineStrip";
import { cx } from "../ui";
import { askHere } from "../voice/VoiceLayer";
import {
	FlagText,
	filterChips,
	MatchScore,
	StatusLabel,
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

/** The columns: Tender, Value, EMD, Closes, [Status,] Match, and the chevron. */
const COLS = "md:grid-cols-[minmax(0,1fr)_6rem_5.5rem_7rem_5rem_1rem]";
const COLS_KEPT =
	"md:grid-cols-[minmax(0,1fr)_6rem_5.5rem_7rem_9.5rem_4.5rem_1rem]";

const SORT_WORDS: Record<Sort, Record<Order, string>> = {
	score: { desc: "best match first", asc: "lowest match first" },
	closing: { asc: "closing soonest first", desc: "closing latest first" },
	value: { desc: "highest value first", asc: "lowest value first" },
	emd: { desc: "highest EMD first", asc: "lowest EMD first" },
	status: { asc: "earliest stage first", desc: "latest stage first" },
};

/** A column header that sorts the list; a second click turns the order round. */
function SortHeader({
	sort,
	label,
	filter,
	align = "right",
}: {
	sort: Sort;
	label: string;
	filter: TenderFilter;
	align?: "left" | "right";
}) {
	const active = filter.sort === sort;
	const order = active ? (filter.order ?? NATURAL_ORDER[sort]) : null;
	const next: Order =
		active && order ? (order === "asc" ? "desc" : "asc") : NATURAL_ORDER[sort];
	return (
		<button
			type="button"
			onClick={() => setFilter((f) => ({ ...f, sort, order: next }))}
			aria-label={`Sort by ${label}, ${SORT_WORDS[sort][next]}`}
			className={cx(
				"group inline-flex items-center gap-1 hover:text-ink",
				align === "right" ? "justify-self-end" : "justify-self-start",
				active && "text-ink",
			)}
		>
			{label}
			<IconChevronDown
				aria-hidden
				className={cx(
					"size-3 transition-transform",
					active ? "opacity-100" : "opacity-0 group-hover:opacity-40",
					order === "asc" && "rotate-180",
				)}
			/>
			{active && order && (
				<span className="sr-only">(sorted, {SORT_WORDS[sort][order]})</span>
			)}
		</button>
	);
}

function Row({
	t,
	kept,
	onOpen,
}: {
	t: ScoredTender;
	/** Our tenders: show the bid's stage in its own column. */
	kept: boolean;
	onOpen: (t: ScoredTender) => void;
}) {
	const urgent = isUrgent(t.days_to_close);
	const today = t.days_to_close === 0;
	return (
		<li
			className={cx(
				today &&
					"bg-danger-soft/60 shadow-[inset_3px_0_0_var(--color-danger)] dark:bg-danger-soft/30",
			)}
		>
			<button
				type="button"
				onClick={() => onOpen(t)}
				className={cx(
					"grid w-full items-center gap-x-4 gap-y-1 px-4 py-3.5 text-left transition-colors hover:bg-fill/60 md:px-5",
					kept ? COLS_KEPT : COLS,
				)}
			>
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
						<span className="truncate text-[15px] font-medium">{t.title}</span>
					</span>
					<span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-muted">
						<span className="truncate">{sourceLine(t)}</span>
						<FlagText flags={t.flags} />
					</span>
					{/* Phones: the figures on one line under the title. */}
					<span className="mt-1 flex flex-wrap items-center gap-x-1 text-[13px] text-muted md:hidden">
						{inrShort(t.value)} · EMD {inrShort(t.emd)} ·{" "}
						<span className={urgent ? "font-medium text-danger" : undefined}>
							{daysLeftText(t.days_to_close)}
						</span>{" "}
						·{" "}
						{t.bid ? <StatusLabel status={t.bid.bid_status} /> : `${t.score}%`}
					</span>
				</span>
				<span className="hidden text-right text-[15px] tabular-nums md:block">
					{inrShort(t.value)}
				</span>
				<span className="hidden text-right text-[13px] tabular-nums text-muted md:block">
					{inrShort(t.emd)}
				</span>
				<span className="hidden text-right md:block">
					<span className="block text-[13px] tabular-nums">
						{shortDate(t.closing_at)}
					</span>
					<span
						className={cx(
							"block text-[12px]",
							urgent ? "font-medium text-danger" : "text-muted",
						)}
					>
						{daysLeftText(t.days_to_close)}
					</span>
				</span>
				{kept && (
					<span className="hidden text-[13px] md:block">
						{t.bid ? (
							<StatusLabel status={t.bid.bid_status} />
						) : (
							<span className="text-muted">No bid yet</span>
						)}
					</span>
				)}
				<span className="hidden text-right text-[13px] md:block">
					<MatchScore score={t.score} band={t.band} />
				</span>
				<IconChevronRight className="hidden size-4 text-muted/60 md:block" />
			</button>
		</li>
	);
}

export function TendersView() {
	const scored = useScored();
	const filter = useDemoSelect((s) => s.filter);
	const language = useDemoSelect((s) => s.language) ?? "hi";
	const [openId, setOpenId] = useState<string | null>(null);

	// The active view with no band chosen means Matched, as on Talk.
	const shownFilter = useMemo<TenderFilter | null>(
		() =>
			filter && filter.view === "active" && filter.bands.length === 0
				? { ...filter, bands: ["matched"] }
				: filter,
		[filter],
	);
	const list = useMemo(
		() => (scored && shownFilter ? applyFilter(scored, shownFilter) : []),
		[scored, shownFilter],
	);
	const tally = useMemo(() => (scored ? counts(scored) : null), [scored]);
	const open = useMemo(
		() => scored?.find((t) => t.id === openId) ?? null,
		[scored, openId],
	);
	const onClose = useCallback(() => setOpenId(null), []);

	if (!scored || !filter || !shownFilter || !tally) {
		return (
			<div
				className="mx-auto h-96 max-w-5xl animate-pulse rounded-2xl bg-fill"
				aria-busy="true"
			/>
		);
	}

	const activeTab = tabOf(shownFilter);
	const kept = activeTab === "kept";
	const matched = scored.filter(
		(t) => t.band === "matched" && (t.status === "new" || t.status === "seen"),
	);
	const soon = todayFigures(scored, []).closingSoon.length;
	const summary = [
		{
			label: "Matched",
			value: String(tally.matched),
			note:
				tally.new > 0 ? `${tally.new} new since you last looked` : "All seen",
		},
		{
			label: "Closing in 3 days",
			value: String(soon),
			note: "Matched or kept, not yet submitted",
			alert: soon > 0,
		},
		{
			label: "Value matched",
			value: inrShort(matched.reduce((n, t) => n + t.value, 0)),
			note: "Total of the matched tenders",
		},
		{
			label: "EMD to lodge",
			value: inrShort(matched.reduce((n, t) => n + t.emd, 0)),
			note: "If you bid on all of them",
		},
	];
	const chips = filterChips(filter).filter((c) => c.key !== "keyword");

	return (
		<div className="mx-auto max-w-5xl">
			{/* Summary, as in a Stripe dashboard: the matched list in four figures. */}
			<dl className="grid grid-cols-2 overflow-hidden rounded-2xl bg-card ring-1 ring-black/[0.06] dark:ring-white/[0.08] lg:grid-cols-4">
				{summary.map((f, i) => (
					<div
						key={f.label}
						className={cx(
							"px-5 py-4",
							i % 2 === 1 && "border-l border-border",
							i >= 2 && "border-t border-border lg:border-t-0",
							i === 2 && "lg:border-l",
						)}
					>
						<dt className="text-[13px] text-muted">{f.label}</dt>
						<dd
							className={cx(
								"mt-1 text-[24px] font-semibold leading-tight tabular-nums",
								f.alert && "text-danger",
							)}
						>
							{f.value}
						</dd>
						<dd className="mt-0.5 text-[12px] text-muted">{f.note}</dd>
					</div>
				))}
			</dl>

			{scored && (
				<DeadlineStrip
					tenders={scored}
					language={language}
					onAsk={askHere}
					className="mt-6"
				/>
			)}

			<div className="mt-8 flex flex-col gap-3 md:flex-row md:items-center">
				<LayoutGroup>
					<div
						role="tablist"
						aria-label="Tender lists"
						className="flex gap-0.5 overflow-x-auto rounded-[10px] bg-fill p-0.5 [scrollbar-width:none]"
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
										"relative flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium",
										selected ? "text-ink" : "text-muted hover:text-ink",
									)}
								>
									{selected && (
										<motion.span
											layoutId="tab-pill"
											className="absolute inset-0 rounded-lg bg-card shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
											transition={{ type: "spring", bounce: 0, duration: 0.3 }}
										/>
									)}
									<span className="relative">{tab.label}</span>
									<span className="relative tabular-nums text-muted">
										{tally[tab.key]}
									</span>
								</button>
							);
						})}
					</div>
				</LayoutGroup>
				<label className="relative md:ml-auto md:w-64">
					<span className="sr-only">Search tenders</span>
					<IconSearch className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
					<input
						type="search"
						value={filter.keyword ?? ""}
						onChange={(e) =>
							setFilter((f) => ({
								...f,
								keyword: e.target.value.trim() ? e.target.value : null,
							}))
						}
						placeholder="Search"
						className="h-9 w-full rounded-[10px] bg-fill pl-9 pr-3 text-[15px] placeholder:text-muted"
					/>
				</label>
			</div>

			{/* Voice first: what to say on this screen, in the language chosen. */}
			<p className="mt-3 flex items-start gap-2 text-[13px] text-muted">
				<IconMic className="mt-0.5 size-3.5 shrink-0 text-voice" />
				<span>
					Say{" "}
					<span className="text-ink" lang={language}>
						“{sampleText("filter", language)}”
					</span>{" "}
					to filter, or open a tender and say{" "}
					<span className="text-ink" lang={language}>
						“{sampleText("keep", language)}”
					</span>
					.
				</span>
			</p>

			{chips.length > 0 && (
				<div className="mt-3 flex flex-wrap items-center gap-2 text-[13px]">
					<span className="text-muted">Filtered by voice:</span>
					{chips.map((c) => (
						<span
							key={c.key}
							className="rounded-full bg-voice-soft px-2.5 py-1 font-medium text-voice"
						>
							{c.label}
						</span>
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
						className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-muted hover:bg-fill hover:text-ink"
					>
						<IconX className="size-3.5" /> Clear filters
					</button>
				</div>
			)}

			<div className="mt-4 overflow-hidden rounded-2xl bg-card ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
				<div
					className={cx(
						"hidden gap-x-4 border-b border-border px-5 py-2.5 text-[12px] font-medium text-muted md:grid",
						kept ? COLS_KEPT : COLS,
					)}
				>
					<span>Tender</span>
					<SortHeader sort="value" label="Value" filter={shownFilter} />
					<SortHeader sort="emd" label="EMD" filter={shownFilter} />
					<SortHeader sort="closing" label="Closes" filter={shownFilter} />
					{kept && (
						<SortHeader
							sort="status"
							label="Status"
							filter={shownFilter}
							align="left"
						/>
					)}
					<SortHeader sort="score" label="Match" filter={shownFilter} />
					<span />
				</div>
				{list.length === 0 ? (
					<div className="px-6 py-14 text-center">
						<p className="font-medium">Nothing here</p>
						<p className="mt-1 text-[13px] text-muted">
							{chips.length || filter.keyword
								? "No tender fits these filters. Clear them, or say “filter hatao”."
								: activeTab === "kept"
									? "Tenders you keep appear here. Say “Isko rakh lo” about a matched tender."
									: activeTab === "not_for_us"
										? "Tenders you set aside appear here, with the reason."
										: "No tenders in this list yet. Say “Naye tender dhoondo”."}
						</p>
					</div>
				) : (
					<ul className="divide-y divide-border">
						{list.map((t) => (
							<Row
								key={t.id}
								t={t}
								kept={kept}
								onOpen={(x) => setOpenId(x.id)}
							/>
						))}
					</ul>
				)}
			</div>

			<TenderDrawer tender={open} onClose={onClose} />
		</div>
	);
}
