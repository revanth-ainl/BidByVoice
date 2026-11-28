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
};

export function todayFigures(
	tenders: ScoredTender[],
	requests: PendingRequest[],
): TodayFigures {
	const open = (t: ScoredTender) =>
		(t.status === "kept" && !DONE.includes(t.bid?.bid_status ?? "draft")) ||
		((t.status === "new" || t.status === "seen") && t.band === "matched");
	return {
		newMatches: tenders.filter(
			(t) => t.status === "new" && t.band === "matched",
		).length,
		closingSoon: tenders
			.filter((t) => t.days_to_close >= 0 && t.days_to_close <= 3 && open(t))
			.sort((a, b) => a.days_to_close - b.days_to_close || b.score - a.score),
		waiting: requests.filter((r) => r.status === "pending").length,
		running: tenders.filter(
			(t) =>
				t.status === "kept" && !FINISHED.includes(t.bid?.bid_status ?? "draft"),
		).length,
	};
}
