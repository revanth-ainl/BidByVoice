// Today's figures, for the overview on Talk and the counts in the sidebar: what is new, what closes
// soon, what waits for the user and which bids are running.
import type { BidStatus, PendingRequest, ScoredTender } from "./types";

const DONE: BidStatus[] = [
	"submitted",
	"under_evaluation",
	"awarded",
	"lost",
	"cancelled",
	"no_go",
];
const FINISHED: BidStatus[] = ["lost", "cancelled", "awarded", "no_go"];

export type TodayFigures = {
	/** Matched tenders not yet looked at. */
	newMatches: number;
	/** Matched or kept (not yet submitted) tenders closing within 3 days, soonest first. */
	closingSoon: ScoredTender[];
	/** Approvals asked for by the agent and not yet answered. */
	waiting: number;
	/** Kept tenders whose bid is still going. */
	running: number;
	/** EMDs paid on bids that were lost or cancelled, so due back: how many and how much. */
	emdDue: { count: number; amount: number };
	/** Value of what is still open: matched tenders not yet decided, and running bids. */
	valueInPlay: number;
	/** Where the bids are, from a match to a win. */
	pipeline: Record<PipelineStage, number>;
};

export type PipelineStage = "matched" | "kept" | "go" | "submitted" | "won";

export const PIPELINE: Array<{ stage: PipelineStage; label: string }> = [
	{ stage: "matched", label: "Matched" },
	{ stage: "kept", label: "Kept" },
	{ stage: "go", label: "Go" },
	{ stage: "submitted", label: "Submitted" },
	{ stage: "won", label: "Won" },
];

const PREPARING: BidStatus[] = [
	"draft",
	"details_complete",
	"pq_fix_loop",
	"pq_eligible",
	"tq_fix_loop",
	"tq_cleared",
	"financial_complete",
];

/** The stage of one tender in the pipeline, or null if it is out of it (not for us, lost, no-go). */
export function stageOf(t: ScoredTender): PipelineStage | null {
	if (t.status === "kept") {
		const st = t.bid?.bid_status ?? "draft";
		if (PREPARING.includes(st)) return "kept";
		if (st === "go") return "go";
		if (st === "submitted" || st === "under_evaluation") return "submitted";
		if (st === "awarded") return "won";
		return null;
	}
	if ((t.status === "new" || t.status === "seen") && t.band === "matched")
		return "matched";
	return null;
}

/** Still to bid on: a kept tender not yet submitted, or a matched one not yet decided. */
export function isOpen(t: ScoredTender): boolean {
	return (
		(t.status === "kept" && !DONE.includes(t.bid?.bid_status ?? "draft")) ||
		((t.status === "new" || t.status === "seen") && t.band === "matched")
	);
}

/** Open tenders closing on each of the next `days` days (0 = today), soonest first. */
export function closingByDay(
	tenders: ScoredTender[],
	days = 14,
): Array<{ days: number; tenders: ScoredTender[] }> {
	return Array.from({ length: days }, (_, d) => ({
		days: d,
		tenders: tenders
			.filter((t) => t.days_to_close === d && isOpen(t))
			.sort((a, b) => b.score - a.score),
	}));
}

export function todayFigures(
	tenders: ScoredTender[],
	requests: PendingRequest[],
): TodayFigures {
	// The same rule as the spoken answer to "Kaun se EMD wapas aane hain?".
	const due = tenders.filter(
		(t) =>
			t.status === "kept" &&
			t.bid?.emd_paid &&
			!t.bid.emd_returned &&
			(t.bid.result === "lost" || t.bid.result === "cancelled"),
	);
	const pipeline: Record<PipelineStage, number> = {
		matched: 0,
		kept: 0,
		go: 0,
		submitted: 0,
		won: 0,
	};
	for (const t of tenders) {
		const st = stageOf(t);
		if (st) pipeline[st] += 1;
	}
	return {
		newMatches: tenders.filter(
			(t) => t.status === "new" && t.band === "matched",
		).length,
		closingSoon: tenders
			.filter((t) => t.days_to_close >= 0 && t.days_to_close <= 3 && isOpen(t))
			.sort((a, b) => a.days_to_close - b.days_to_close || b.score - a.score),
		waiting: requests.filter((r) => r.status === "pending").length,
		running: tenders.filter(
			(t) =>
				t.status === "kept" && !FINISHED.includes(t.bid?.bid_status ?? "draft"),
		).length,
		emdDue: due.reduce(
			(a, t) => ({ count: a.count + 1, amount: a.amount + t.emd }),
			{ count: 0, amount: 0 },
		),
		valueInPlay: tenders
			.filter((t) => {
				const st = stageOf(t);
				return st !== null && st !== "won";
			})
			.reduce((n, t) => n + t.value, 0),
		pipeline,
	};
}
