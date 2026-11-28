// Small pieces shared by the Tenders screen and Talk: match bar, band chip, days left, flags, filter chips.
// Colour always comes with words.
import type { TenderFilter } from "@/domain/filters";
import { daysLeftText, inrShort, isUrgent, shortDate } from "@/domain/format";
import {
	BAND_LABEL,
	type Band,
	BID_STATUS_LABEL,
	type BidStatus,
	type ScoredTender,
} from "@/domain/types";
import { IconFlag } from "../icons";
import { Badge, cx, type Tone } from "../ui";

const BAND_TONE: Record<Band, "green" | "amber" | "neutral"> = {
	matched: "green",
	related: "amber",
	low: "neutral",
};

const BAR_FILL: Record<Band, string> = {
	matched: "bg-success",
	related: "bg-warn",
	low: "bg-muted",
};

export function BandChip({ band }: { band: Band }) {
	return <Badge tone={BAND_TONE[band]}>{BAND_LABEL[band]}</Badge>;
}

export function MatchBar({ score, band }: { score: number; band: Band }) {
	return (
		<span className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap">
			<span
				aria-hidden
				className="relative h-1.5 w-14 overflow-hidden rounded-full bg-border"
			>
				<span
					className={cx(
						"absolute inset-y-0 left-0 rounded-full",
						BAR_FILL[band],
					)}
					style={{ width: `${Math.max(3, Math.min(100, score))}%` }}
				/>
			</span>
			<span className="font-semibold tabular-nums">
				{score}
				<span className="text-xs font-normal text-muted"> %</span>
			</span>
		</span>
	);
}

export function ClosesCell({ t }: { t: ScoredTender }) {
	const urgent = isUrgent(t.days_to_close);
	return (
		<span className="flex flex-col">
			<span className="tabular-nums">{shortDate(t.closing_at)}</span>
			<span
				className={cx(
					"text-xs",
					urgent
						? "font-semibold text-danger"
						: t.days_to_close < 0
							? "text-muted"
							: "text-muted",
				)}
			>
				{daysLeftText(t.days_to_close)}
			</span>
		</span>
	);
}

export function Flags({ flags }: { flags: string[] }) {
	if (!flags.length) return null;
	return (
		<span className="flex flex-wrap gap-1">
			{flags.map((f) => (
				<Badge key={f} tone={f === "Brand-specific" ? "red" : "blue"}>
					<IconFlag className="size-3" />
					{f}
				</Badge>
			))}
		</span>
	);
}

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
	if (f.sort === "closing")
		chips.push({ key: "sort", label: "Closing soonest first" });
	if (f.sort === "value") chips.push({ key: "sort", label: "Biggest first" });
	return chips;
}

const BID_TONE: Partial<Record<BidStatus, Tone>> = {
	go: "green",
	awarded: "green",
	no_go: "red",
	submitted: "blue",
	under_evaluation: "blue",
	lost: "neutral",
	cancelled: "neutral",
};

/** Where our bid is: Go, Submitted, Won, Lost… (shown only for tenders we bid on). */
export function BidChip({ t }: { t: ScoredTender }) {
	if (!t.bid) return null;
	const st = t.bid.bid_status;
	return (
		<Badge tone={BID_TONE[st] ?? "violet"}>
			{BID_STATUS_LABEL[st]}
			{st === "lost" && t.bid.our_rank ? ` · L${t.bid.our_rank}` : ""}
		</Badge>
	);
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
