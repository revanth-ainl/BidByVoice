// Which tenders a view shows, and in what order (C12). The same filter drives the Tenders screen and what
// is read out, so what you hear always matches what you see.
import { byScore } from "./scoring";
import type { Band, BidStatus, Portal, ScoredTender, StateName } from "./types";

export type View = "active" | "kept" | "not_for_us" | "all";
export type Sort = "score" | "closing" | "value" | "emd" | "status";
export type Order = "asc" | "desc";

/** Each sort's own direction: best match, soonest, biggest, biggest EMD, earliest stage first. */
export const NATURAL_ORDER: Record<Sort, Order> = {
	score: "desc",
	closing: "asc",
	value: "desc",
	emd: "desc",
	status: "asc",
};

/** A bid's stages in the order they happen, for sorting by status. */
export const STATUS_ORDER: BidStatus[] = [
	"draft",
	"details_complete",
	"pq_fix_loop",
	"pq_eligible",
	"tq_fix_loop",
	"tq_cleared",
	"financial_complete",
	"go",
	"submitted",
	"under_evaluation",
	"awarded",
	"lost",
	"cancelled",
	"no_go",
];

export type TenderFilter = {
	view: View;
	/** Bands to include in the active view; empty means all. */
	bands: Band[];
	value_min: number | null;
	value_max: number | null;
	/** Closing within this many days from today (0 = today). */
	closes_within: number | null;
	portals: Portal[];
	states: StateName[];
	keyword: string | null;
	sort: Sort;
	/** Set when a column is clicked twice; otherwise the sort's own direction. */
	order?: Order;
};

export const DEFAULT_FILTER: TenderFilter = {
	view: "active",
	bands: [],
	value_min: null,
	value_max: null,
	closes_within: null,
	portals: [],
	states: [],
	keyword: null,
	sort: "score",
};

function inView(t: ScoredTender, view: View): boolean {
	switch (view) {
		case "kept":
			return t.status === "kept";
		case "not_for_us":
			return t.status === "not_for_us";
		case "all":
			return true;
		default:
			return (
				(t.status === "new" || t.status === "seen") && t.days_to_close >= 0
			);
	}
}

function matchesKeyword(t: ScoredTender, keyword: string): boolean {
	const k = keyword.toLowerCase();
	return [
		t.title,
		t.category,
		t.summary,
		t.authority,
		t.buyer_short,
		...t.keywords,
	]
		.join(" ")
		.toLowerCase()
		.includes(k);
}

export function applyFilter(
	tenders: ScoredTender[],
	f: TenderFilter,
): ScoredTender[] {
	const list = tenders.filter((t) => {
		if (!inView(t, f.view)) return false;
		if (f.bands.length && !f.bands.includes(t.band)) return false;
		if (f.value_min !== null && t.value < f.value_min) return false;
		if (f.value_max !== null && t.value > f.value_max) return false;
		if (
			f.closes_within !== null &&
			(t.days_to_close < 0 || t.days_to_close > f.closes_within)
		)
			return false;
		if (f.portals.length && !f.portals.includes(t.portal)) return false;
		if (f.states.length && !f.states.includes(t.state)) return false;
		if (f.keyword && !matchesKeyword(t, f.keyword)) return false;
		return true;
	});
	const sorted = [...list];
	const dir = (f.order ?? NATURAL_ORDER[f.sort]) === "asc" ? 1 : -1;
	const key = (t: ScoredTender): number | null => {
		switch (f.sort) {
			case "closing":
				return t.days_to_close;
			case "value":
				return t.value;
			case "emd":
				return t.emd;
			case "status":
				return t.bid ? STATUS_ORDER.indexOf(t.bid.bid_status) : null;
			default:
				return t.score;
		}
	};
	sorted.sort((a, b) => {
		// Closed tenders always last; tenders with nothing to sort by after the rest.
		const closed = Number(a.days_to_close < 0) - Number(b.days_to_close < 0);
		if (closed) return closed;
		const ka = key(a);
		const kb = key(b);
		if (ka === null || kb === null)
			return Number(ka === null) - Number(kb === null);
		return dir * (ka - kb) || byScore(a, b);
	});
	return sorted;
}

/** Counts for the tabs of the Tenders screen. */
export function counts(tenders: ScoredTender[]) {
	const active = tenders.filter((t) => inView(t, "active"));
	return {
		matched: active.filter((t) => t.band === "matched").length,
		related: active.filter((t) => t.band === "related").length,
		low: active.filter((t) => t.band === "low").length,
		kept: tenders.filter((t) => t.status === "kept").length,
		not_for_us: tenders.filter((t) => t.status === "not_for_us").length,
		new: active.filter((t) => t.status === "new" && t.band === "matched")
			.length,
	};
}

/** True when the filter narrows anything beyond the view itself. */
export function isFiltered(f: TenderFilter): boolean {
	return (
		f.bands.length > 0 ||
		f.value_min !== null ||
		f.value_max !== null ||
		f.closes_within !== null ||
		f.portals.length > 0 ||
		f.states.length > 0 ||
		f.keyword !== null ||
		f.sort !== "score"
	);
}
