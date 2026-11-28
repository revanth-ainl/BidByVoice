// How well a tender fits the company profile, check by check (C11). Worked out every time it is shown,
// so a profile or threshold change re-scores every tender at once.
import type {
	Band,
	Check,
	MatchedTender,
	Profile,
	ScoredTender,
	Thresholds,
} from "./types";

/** Points per check. The best possible score is 95: no tender is ever presented as a certainty. */
export const WEIGHTS = {
	category: 35,
	value: 15,
	emd: 10,
	location: 25,
	time: 10,
} as const;

/** A tender with a word we don't do can score at most this. */
const EXCLUDED_CAP = 20;
/** A tender outside our states can score at most this (it lands in Related at best). */
const OUTSIDE_REGION_CAP = 60;

const DAY = 24 * 60 * 60 * 1000;
const IST_OFFSET = 5.5 * 60 * 60 * 1000;

/** Whole calendar days from today to the closing day, in India time. 0 = closes today, < 0 = closed. */
export function daysToClose(
	closingIso: string,
	now: Date = new Date(),
): number {
	const dayIndex = (t: number) => Math.floor((t + IST_OFFSET) / DAY);
	const closing = new Date(closingIso).getTime();
	if (closing < now.getTime()) {
		const diff = dayIndex(closing) - dayIndex(now.getTime());
		return diff >= 0 ? -1 : diff;
	}
	return dayIndex(closing) - dayIndex(now.getTime());
}

export function bandOf(score: number, t: Thresholds): Band {
	if (score >= t.matched) return "matched";
	if (score >= t.related) return "related";
	return "low";
}

const norm = (w: string) => w.trim().toLowerCase();

function categoryCheck(t: MatchedTender, p: Profile): Check {
	const wanted = new Set(p.keywords_include.map(norm));
	const hits = t.keywords.map(norm).filter((k) => wanted.has(k));
	if (hits.length === 0) {
		return {
			name: "category",
			result: "fail",
			detail: `${t.category} is not in what you do`,
			data: { category: t.category, hits: [] },
			points: 0,
		};
	}
	const points = hits.length >= 2 ? WEIGHTS.category : WEIGHTS.category - 7;
	return {
		name: "category",
		result: "pass",
		detail: `${t.category}: matches ${hits.join(", ")}`,
		data: { category: t.category, hits },
		points,
	};
}

function excludedCheck(t: MatchedTender, p: Profile): Check {
	const banned = new Set(p.keywords_exclude.map(norm));
	const hits = t.keywords.map(norm).filter((k) => banned.has(k));
	return hits.length
		? {
				name: "excluded",
				result: "fail",
				detail: `You don't do ${hits.join(", ")}`,
				data: { hits },
				points: 0,
			}
		: {
				name: "excluded",
				result: "pass",
				detail: "Nothing you have ruled out",
				data: { hits: [] },
				points: 0,
			};
}

function valueCheck(t: MatchedTender, p: Profile): Check {
	const { value_min: min, value_max: max } = p;
	const data = { value: t.value, min, max };
	if (min === null && max === null) {
		return {
			name: "value",
			result: "unknown",
			detail: "No value range set",
			data,
			points: Math.round(WEIGHTS.value / 2),
		};
	}
	if ((min === null || t.value >= min) && (max === null || t.value <= max)) {
		return {
			name: "value",
			result: "pass",
			detail: "Value is in your range",
			data,
			points: WEIGHTS.value,
		};
	}
	const near =
		(max !== null && t.value > max && t.value <= max * 1.5) ||
		(min !== null && t.value < min && t.value >= min * 0.5);
	const above = max !== null && t.value > max;
	return {
		name: "value",
		result: "fail",
		detail: above ? "Value is above your range" : "Value is below your range",
		data: { ...data, direction: above ? "above" : "below" },
		points: near ? Math.round(WEIGHTS.value * 0.4) : 0,
	};
}

function emdCheck(t: MatchedTender, p: Profile): Check {
	const data = { emd: t.emd, max: p.emd_max };
	if (p.emd_max === null) {
		return {
			name: "emd",
			result: "unknown",
			detail: "No EMD limit set",
			data,
			points: Math.round(WEIGHTS.emd / 2),
		};
	}
	return t.emd <= p.emd_max
		? {
				name: "emd",
				result: "pass",
				detail: "EMD is within your limit",
				data,
				points: WEIGHTS.emd,
			}
		: {
				name: "emd",
				result: "fail",
				detail: "EMD is above your limit",
				data,
				points: 0,
			};
}

function locationCheck(t: MatchedTender, p: Profile): Check {
	const data = { state: t.state, location: t.location };
	if (p.states.length === 0) {
		return {
			name: "location",
			result: "unknown",
			detail: "No states chosen",
			data,
			points: Math.round(WEIGHTS.location / 2),
		};
	}
	return p.states.includes(t.state)
		? {
				name: "location",
				result: "pass",
				detail: `${t.location}, ${t.state}`,
				data,
				points: WEIGHTS.location,
			}
		: {
				name: "location",
				result: "fail",
				detail: `${t.state} is outside your states`,
				data,
				points: 0,
			};
}

function timeCheck(days: number, p: Profile): Check {
	const data = { days, min: p.min_days_to_close };
	if (days < 0) {
		return {
			name: "time",
			result: "fail",
			detail: "Closed",
			data,
			points: 0,
		};
	}
	if (days < p.min_days_to_close) {
		return {
			name: "time",
			result: "fail",
			detail:
				days === 0
					? "Closes today"
					: `Only ${days} day${days === 1 ? "" : "s"} left`,
			data,
			points: 3,
		};
	}
	return {
		name: "time",
		result: "pass",
		detail: `${days} days left`,
		data,
		points: days >= 7 ? WEIGHTS.time : WEIGHTS.time - 3,
	};
}

export function scoreTender(
	t: MatchedTender,
	p: Profile,
	now: Date = new Date(),
): ScoredTender {
	const days = daysToClose(t.closing_at, now);
	const checks = [
		categoryCheck(t, p),
		valueCheck(t, p),
		emdCheck(t, p),
		locationCheck(t, p),
		timeCheck(days, p),
		excludedCheck(t, p),
	];
	let score = checks.reduce((sum, c) => sum + c.points, 0);
	if (checks.find((c) => c.name === "excluded")?.result === "fail")
		score = Math.min(score, EXCLUDED_CAP);
	if (checks.find((c) => c.name === "location")?.result === "fail")
		score = Math.min(score, OUTSIDE_REGION_CAP);
	score = Math.max(0, Math.min(100, Math.round(score)));
	return {
		...t,
		score,
		band: bandOf(score, p.thresholds),
		checks,
		days_to_close: days,
	};
}

/** Best first; among equal scores, the one closing soonest first. */
export function byScore(a: ScoredTender, b: ScoredTender) {
	return b.score - a.score || a.days_to_close - b.days_to_close;
}

export function scoreAll(
	tenders: MatchedTender[],
	p: Profile,
	now: Date = new Date(),
): ScoredTender[] {
	return tenders
		.filter((t) => !t.held_back)
		.map((t) => scoreTender(t, p, now))
		.sort(byScore);
}

/** The reasons a tender matched, and what did not, for "why is it a match?". */
export function reasons(t: ScoredTender) {
	const shown = t.checks.filter(
		(c) => !(c.name === "excluded" && c.result === "pass"),
	);
	return {
		passed: shown.filter((c) => c.result === "pass"),
		failed: shown.filter((c) => c.result === "fail"),
		unknown: shown.filter((c) => c.result === "unknown"),
	};
}
