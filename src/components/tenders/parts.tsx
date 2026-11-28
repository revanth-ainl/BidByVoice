// Small pieces shared by the Tenders screen, its panel and Talk: the match score, a bid's status, flags,
// filter chips and source and place lines. Colour always comes with words.
import type { TenderFilter } from "@/domain/filters";
import { inrShort } from "@/domain/format";
import {
	BAND_LABEL,
	type Band,
	BID_STATUS_LABEL,
	type BidStatus,
	type ScoredTender,
} from "@/domain/types";
import { IconFlag } from "../icons";
import { cx } from "../ui";

/** Plain words for each part of the filter, as chips. */
export function filterChips(
	f: TenderFilter,
): Array<{ key: string; label: string }> {
	const chips: Array<{ key: string; label: string }> = [];
	if (f.value_min !== null)
		chips.push({
			key: "value_min",
			label: `Value from ${inrShort(f.value_min)}`,
		});
	if (f.value_max !== null)
		chips.push({
			key: "value_max",
			label: `Value up to ${inrShort(f.value_max)}`,
		});
	if (f.closes_within !== null)
		chips.push({
			key: "closes_within",
			label:
				f.closes_within === 0
					? "Closing today"
					: `Closing within ${f.closes_within} days`,
		});
	if (f.portals.length)
		chips.push({ key: "portals", label: `Portal: ${f.portals.join(", ")}` });
	if (f.states.length)
		chips.push({ key: "states", label: `State: ${f.states.join(", ")}` });
	if (f.keyword) chips.push({ key: "keyword", label: `“${f.keyword}”` });
	// Spoken sorts show as chips; a sort from a column header shows on the column instead.
	if (!f.order && f.sort === "closing")
		chips.push({ key: "sort", label: "Closing soonest first" });
	if (!f.order && f.sort === "value")
		chips.push({ key: "sort", label: "Biggest first" });
	return chips;
}

/** "GHMC · TGTS · TGTS-2026-1219": buyer, portal and tender number, without repeating a name. */
export function sourceLine(
	t: Pick<ScoredTender, "buyer_short" | "portal" | "portal_tender_id">,
	withId = true,
): string {
	return [
		t.buyer_short,
		t.portal !== t.buyer_short ? t.portal : null,
		withId ? t.portal_tender_id : null,
	]
		.filter(Boolean)
		.join(" · ");
}

/** "Hyderabad, Telangana", or just the location when it already names the state. */
export function placeLine(t: Pick<ScoredTender, "location" | "state">): string {
	return t.location.includes(t.state)
		? t.location
		: `${t.location}, ${t.state}`;
}

const DOT: Record<Band, string> = {
	matched: "bg-success",
	related: "bg-warn",
	low: "bg-muted/50",
};

/** "● 95%": the match as a quiet number with a small band dot; the band name is read by screen readers. */
export function MatchScore({ score, band }: { score: number; band: Band }) {
	return (
		<span className="inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums">
			<span aria-hidden className={cx("size-1.5 rounded-full", DOT[band])} />
			<span className="font-medium">{score}%</span>
			<span className="sr-only">{BAND_LABEL[band]}</span>
		</span>
	);
}

/** Flags as quiet text: "Corrigendum issued · Brand-specific". */
export function FlagText({ flags }: { flags: string[] }) {
	if (!flags.length) return null;
	return (
		<span className="inline-flex flex-wrap items-center gap-x-2 text-[12px]">
			{flags.map((f) => (
				<span
					key={f}
					className={cx(
						"inline-flex items-center gap-1",
						f === "Brand-specific" ? "text-warn" : "text-muted",
					)}
				>
					<IconFlag className="size-3" />
					{f}
				</span>
			))}
		</span>
	);
}

type Stage =
	| "draft"
	| "progress"
	| "fixing"
	| "sent"
	| "awarded"
	| "lost"
	| "closed";

function stageOf(s: BidStatus): Stage {
	switch (s) {
		case "draft":
			return "draft";
		case "pq_fix_loop":
		case "tq_fix_loop":
			return "fixing";
		case "submitted":
		case "under_evaluation":
			return "sent";
		case "awarded":
			return "awarded";
		case "lost":
			return "lost";
		case "cancelled":
		case "no_go":
			return "closed";
		default:
			return "progress";
	}
}

const STAGE_COLOR: Record<Stage, string> = {
	draft: "text-muted",
	progress: "text-warn",
	fixing: "text-danger",
	sent: "text-voice",
	awarded: "text-success",
	lost: "text-danger",
	closed: "text-muted",
};

/** A bid's stage as a small mark, as Linear shows an issue's status: empty, part-filled, done or stopped. */
export function StatusIcon({ status }: { status: BidStatus }) {
	const stage = stageOf(status);
	return (
		<svg
			viewBox="0 0 14 14"
			className={cx("size-3.5 shrink-0", STAGE_COLOR[stage])}
			aria-hidden
		>
			{stage === "draft" && (
				<circle
					cx="7"
					cy="7"
					r="5.5"
					fill="none"
					stroke="currentColor"
					strokeWidth="1.5"
					strokeDasharray="2.2 1.6"
				/>
			)}
			{(stage === "progress" || stage === "fixing" || stage === "sent") && (
				<>
					<circle
						cx="7"
						cy="7"
						r="5.5"
						fill="none"
						stroke="currentColor"
						strokeWidth="1.5"
					/>
					<path
						d={
							stage === "sent"
								? "M7 3.5 A3.5 3.5 0 1 1 3.5 7 L7 7 Z"
								: "M7 3.5 A3.5 3.5 0 0 1 7 10.5 Z"
						}
						fill="currentColor"
					/>
				</>
			)}
			{stage === "awarded" && (
				<>
					<circle cx="7" cy="7" r="6.5" fill="currentColor" />
					<path
						d="M4.3 7.2 6.2 9 9.8 5.2"
						fill="none"
						stroke="white"
						strokeWidth="1.6"
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
				</>
			)}
			{(stage === "lost" || stage === "closed") && (
				<>
					<circle cx="7" cy="7" r="6.5" fill="currentColor" />
					<path
						d="M5 5 9 9M9 5 5 9"
						stroke="white"
						strokeWidth="1.5"
						strokeLinecap="round"
					/>
				</>
			)}
		</svg>
	);
}

/** "◔ Submitted": the mark and the stage's name. */
export function StatusLabel({ status }: { status: BidStatus }) {
	return (
		<span className="inline-flex items-center gap-1.5 whitespace-nowrap">
			<StatusIcon status={status} />
			{BID_STATUS_LABEL[status]}
		</span>
	);
}
