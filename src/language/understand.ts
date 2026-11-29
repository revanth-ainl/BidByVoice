// Understanding (rules, no model): what was said → one intent with its details.
// Pure functions: no browser objects, so they can be tested directly.

import type { TenderFilter } from "@/domain/filters";
import type { NfuReasonCode, Portal, Profile, StateName } from "@/domain/types";
import { type DayRef, findDay } from "./dates";
import * as L from "./lexicon";
import { firstOf, hasAny, normalize } from "./normalize";
import { findAmounts, plainNumbers } from "./numbers";

export type TenderRef =
	| { kind: "ordinal"; n: number }
	| { kind: "buyer"; ids: string[]; name: string }
	| { kind: "this" }
	| { kind: "last" };

export type FilterChange = Partial<TenderFilter>;

export type Reason = { code: NfuReasonCode; comment: string | null };

export type Intent =
	| { type: "briefing" }
	| { type: "list" }
	| { type: "more" }
	| { type: "why"; ref: TenderRef | null }
	| { type: "detail"; field: L.DetailField; ref: TenderRef | null }
	| { type: "filter"; filter: FilterChange }
	| { type: "filter_clear" }
	| { type: "keep"; ref: TenderRef | null }
	| { type: "not_for_us"; ref: TenderRef | null; reason: Reason | null }
	| { type: "restore"; ref: TenderRef | null }
	| { type: "search_now" }
	| { type: "last_search" }
	| { type: "yes" }
	| { type: "no" }
	| {
			type: "correct";
			amount: number | null;
			ref: TenderRef | null;
			reason: Reason | null;
	  }
	| { type: "undo" }
	| { type: "repeat" }
	| { type: "stop" }
	| { type: "slower" }
	| { type: "reset_demo" }
	| { type: "help" }
	| { type: "profile_read" }
	| { type: "profile_set"; change: Partial<Profile> }
	| { type: "eligibility"; ref: TenderRef | null }
	| {
			type: "decision";
			decision: "go" | "no_go";
			ref: TenderRef | null;
			reason: string | null;
	  }
	| { type: "submit_request" }
	| { type: "submitted"; ref: TenderRef | null }
	| { type: "won"; ref: TenderRef | null; amount: number | null }
	| { type: "lost"; ref: TenderRef | null; rank: number | null }
	| { type: "approvals" }
	| { type: "approve"; ref: TenderRef | null }
	| { type: "reject"; ref: TenderRef | null }
	| { type: "status_running" }
	| { type: "status_deadlines" }
	| { type: "closing_on"; day: DayRef }
	| { type: "status_emd" }
	| { type: "start_agent"; ref: TenderRef | null }
	| { type: "unknown" };

/** Names a buyer can be called by, per tender, for references like "GHMC wala". */
export type Vocabulary = {
	buyers: Array<{ id: string; names: string[] }>;
};

export type Understood = {
	text: string;
	normalized: string;
	intent: Intent;
};

const words = (t: string) => (t ? t.split(" ") : []);

function remove(text: string, phrases: readonly string[]): string {
	let out = ` ${text} `;
	for (const p of phrases) out = out.replaceAll(` ${p} `, " ");
	return out.replace(/\s+/g, " ").trim();
}

// ── Tender references (F4) ─────────────────────────────────────────────────────────────────────

export function findRef(text: string, vocab: Vocabulary): TenderRef | null {
	const t = remove(text, L.NOT_REFERENCES);

	// "number 2", "2 number wala"
	const ws = words(t);
	for (const n of plainNumbers(t)) {
		const before = ws[n.index - 1];
		const after = ws[n.index + 1];
		if (
			(before === "number" || after === "number") &&
			n.value >= 1 &&
			n.value <= 20
		)
			return { kind: "ordinal", n: n.value };
	}
	for (const o of L.ORDINALS)
		if (hasAny(t, o.words)) return { kind: "ordinal", n: o.n };
	if (hasAny(t, L.LAST_ONE)) return { kind: "last" };

	// Buyer names: longest name first, so "nit warangal" beats "warangal".
	const hits = new Map<string, string[]>();
	for (const b of vocab.buyers) {
		const names = [...b.names].sort((a, z) => z.length - a.length);
		const name = names.find((nm) => nm && hasAny(t, [nm]));
		if (name) hits.set(name, [...(hits.get(name) ?? []), b.id]);
	}
	if (hits.size > 0) {
		const [name, ids] = [...hits.entries()].sort(
			(a, z) => z[0].length - a[0].length,
		)[0];
		return { kind: "buyer", ids, name };
	}

	if (hasAny(t, L.THIS_ONE)) return { kind: "this" };
	return null;
}

// ── Reasons for "not for us" ────────────────────────────────────────────────────────────────────

export function findReason(text: string): Reason | null {
	for (const r of L.REASONS)
		if (hasAny(text, r.words)) return { code: r.code, comment: null };
	// Anything said after the "not for us" words, other than the reference, is kept as the reason.
	let rest = remove(text, [...L.NOT_FOR_US, ...L.NO]);
	rest = remove(rest, [
		...L.THIS_ONE,
		...L.ORDINALS.flatMap((o) => o.words),
		"wala",
		"wale",
		"wali",
		"hai",
		"ki",
		"kyunki",
		"because",
		"क्योंकि",
		"है",
		"వాలా",
		"ఎందుకంటే",
		"ಏಕೆಂದರೆ",
		"ಯಾಕೆಂದರೆ",
		"tender",
		// Filler that is not a reason.
		"the",
		"one",
		"is",
		"a",
		"an",
		"of",
		"us",
		"for",
		"not",
		"please",
		"ko",
		"isko",
		"bhi",
		"को",
		"भी",
	]);
	return rest.length >= 4 ? { code: "other", comment: rest } : null;
}

// ── Filters (C12) ──────────────────────────────────────────────────────────────────────────────

function slice(ws: string[], from: number, to: number) {
	return ws.slice(Math.max(0, from), Math.max(0, to)).join(" ");
}

export function parseFilter(text: string): FilterChange {
	const change: FilterChange = {};
	const ws = words(text);

	for (const a of findAmounts(text)) {
		const after = slice(ws, a.end, a.end + 3);
		const before = slice(ws, a.start - 3, a.start);
		if (hasAny(after, L.ABOVE) || hasAny(before, L.ABOVE))
			change.value_min = a.value;
		else if (hasAny(after, L.BELOW) || hasAny(before, L.BELOW))
			change.value_max = a.value;
	}

	if (hasAny(text, L.TODAY_CLOSING)) change.closes_within = 0;
	else if (hasAny(text, L.THIS_WEEK)) change.closes_within = 7;
	else
		for (const n of plainNumbers(text)) {
			const next = ws[n.index + 1];
			if (next && hasAny(next, L.DAYS_WORDS)) {
				change.closes_within = n.value;
				break;
			}
		}

	const portals = L.PORTALS.filter((p) => hasAny(text, p.words)).map(
		(p) => p.key,
	);
	if (portals.length) change.portals = portals as Portal[];
	const states = L.STATES.filter((s) => hasAny(text, s.words)).map(
		(s) => s.key,
	);
	if (states.length) change.states = states as StateName[];
	const topic = L.TOPICS.find((tp) => hasAny(text, tp.words));
	if (topic) change.keyword = topic.key;

	if (hasAny(text, L.BAND_LOW)) {
		change.view = "active";
		change.bands = ["low"];
	} else if (hasAny(text, L.BAND_RELATED)) {
		change.view = "active";
		change.bands = ["related"];
	}
	if (hasAny(text, L.VIEW_KEPT)) {
		change.view = "kept";
		change.bands = [];
	} else if (hasAny(text, L.VIEW_NFU)) {
		change.view = "not_for_us";
		change.bands = [];
	}

	// A spoken sort uses its own direction ("biggest first", "soonest first").
	if (hasAny(text, L.SORT_BIGGEST)) {
		change.sort = "value";
		change.order = undefined;
	} else if (hasAny(text, L.SORT_SOONEST)) {
		change.sort = "closing";
		change.order = undefined;
	}

	return change;
}

// ── Company profile (C10) ──────────────────────────────────────────────────────────────────────

const PROFILE_WORK = [
	"karte hain",
	"karte hai",
	"karte",
	"we do",
	"we work",
	"we supply",
	"hamara kaam",
	"humara kaam",
	"our work",
	"करते हैं",
	"करते",
	"चाहिए",
	"చేస్తాము",
	"చేస్తాం",
	"మా పని",
	"కావాలి",
	"ಮಾಡುತ್ತೇವೆ",
	"ಮಾಡ್ತೀವಿ",
	"ಮಾಡುವುದಿಲ್ಲ",
	"ಮಾಡಲ್ಲ",
	"ನಮ್ಮ ಕೆಲಸ",
	"ಬೇಕು",
	"chahiye",
	"want",
];
const PROFILE_LIMITS = [
	"max value",
	"min value",
	"maximum value",
	"minimum value",
	"value range",
	"emd limit",
	"kam se kam",
	"at least",
	"कम से कम",
	"కనీసం",
	"ಕನಿಷ್ಠ",
	"zyada nahi",
	"jyada nahi",
	"not more than",
	"no more than",
	"ज़्यादा नहीं",
	"ज्यादा नहीं",
	"మించకూడదు",
	"ಮೀರಬಾರದು",
];

export function parseProfile(text: string): Partial<Profile> | null {
	const ws = words(text);
	const change: Partial<Profile> = {};

	// Topics we don't do: within the four words before "nahi karte" / "don't do".
	const exclude = new Set<string>();
	const dont = firstOf(text, L.DONT_DO);
	if (dont) {
		const at = ` ${text} `.indexOf(` ${dont}`);
		const before = words(text.slice(0, Math.max(0, at)).trim())
			.slice(-4)
			.join(" ");
		for (const tp of L.TOPICS)
			if (hasAny(before, tp.words)) exclude.add(tp.key);
		// "...ka kaam nahi karte" also covers words two before the verb.
		const after = words(text.slice(at + dont.length + 1).trim())
			.slice(0, 3)
			.join(" ");
		for (const tp of L.TOPICS)
			if (hasAny(after, tp.words) && !dont.startsWith("nahi"))
				exclude.add(tp.key);
	}
	const include = L.TOPICS.filter(
		(tp) => hasAny(text, tp.words) && !exclude.has(tp.key),
	).map((tp) => tp.key);
	if (include.length) change.keywords_include = include;
	if (exclude.size) change.keywords_exclude = [...exclude];

	const states = L.STATES.filter((s) => hasAny(text, s.words)).map(
		(s) => s.key,
	);
	if (states.length) change.states = states as StateName[];

	// Amounts: one near "emd" is the EMD limit; two others are a range; one with "tak" / "up to" a maximum.
	const amounts = findAmounts(text);
	const valueAmounts = amounts.filter((a) => {
		const near = slice(ws, a.start - 3, a.start);
		if (hasAny(near, ["emd", "bayana"])) {
			change.emd_max = a.value;
			return false;
		}
		return true;
	});
	if (valueAmounts.length >= 2) {
		const [x, y] = valueAmounts;
		change.value_min = Math.min(x.value, y.value);
		change.value_max = Math.max(x.value, y.value);
	} else if (valueAmounts.length === 1) {
		const a = valueAmounts[0];
		const around = `${slice(ws, a.start - 3, a.start)} ${slice(ws, a.end, a.end + 3)}`;
		if (
			hasAny(around, [
				"min",
				"minimum",
				"se upar",
				"above",
				"kam se kam",
				"at least",
				...L.ABOVE,
			])
		)
			change.value_min = a.value;
		else change.value_max = a.value;
	}

	// "kam se kam teen din", "at least 3 days"
	for (const n of plainNumbers(text)) {
		const next = ws[n.index + 1];
		if (next && hasAny(next, L.DAYS_WORDS)) {
			change.min_days_to_close = n.value;
			break;
		}
	}

	return Object.keys(change).length ? change : null;
}

// ── Decisions and results (C5, C7) ─────────────────────────────────────────────────────────────

/** Words around a decision that are not its reason. */
const DECISION_FILLER = [
	...L.GO,
	...L.NO_GO,
	...L.THIS_ONE,
	...L.ORDINALS.flatMap((o) => o.words),
	"mein",
	"me",
	"main",
	"में",
	"karo",
	"kar",
	"do",
	"wala",
	"wale",
	"tender",
	"par",
	"pe",
	"ke",
	"ki",
	"ka",
	"liye",
	"kyunki",
	"because",
	"since",
	"हम",
	"है",
	"क्योंकि",
	"ఎందుకంటే",
	"ಏಕೆಂದರೆ",
	"ಯಾಕೆಂದರೆ",
	"ಮಾಡಿ",
	"ಮಾಡೋಣ",
	"ಮತ್ತು",
	"ಹೌದು",
	"for",
	"the",
	"on",
	"this",
	"it",
	"one",
	"and",
	"aur",
	"हाँ",
];

/** The reason given with a Go / No-Go, or null when there is none (F7). */
export function decisionReason(text: string, vocab: Vocabulary): string | null {
	let rest = ` ${text} `;
	for (const b of vocab.buyers)
		for (const n of b.names) if (n) rest = rest.replaceAll(` ${n} `, " ");
	// Two-word decision phrases ("no go", "నో గో") go whole, so no half of them is left as the reason.
	rest = ` ${remove(
		rest.trim(),
		[...L.NO_GO, ...L.GO].filter((p) => p.includes(" ")),
	)} `;
	const words = rest
		.trim()
		.split(" ")
		.filter((w) => w && !DECISION_FILLER.includes(w));
	const reason = words.join(" ").trim();
	return reason.length >= 4 ? reason : null;
}

/** Our place in the result: "doosre number par" → 2, "L2" → 2, "rank 3" → 3. Also returns the text without it. */
export function findRank(text: string): { rank: number | null; rest: string } {
	const ws = words(text);
	const l = ws.findIndex((w) => /^l[1-9]$/.test(w));
	if (l >= 0)
		return {
			rank: Number(ws[l].slice(1)),
			rest: [...ws.slice(0, l), ...ws.slice(l + 1)].join(" "),
		};
	const num = (w?: string) => (w && /^\d+$/.test(w) ? Number(w) : null);
	for (const phrase of L.RANK_WORDS) {
		const padded = ` ${text} `;
		const at = padded.indexOf(` ${phrase} `);
		if (at < 0) continue;
		const before = words(padded.slice(0, at).trim());
		const after = words(padded.slice(at + phrase.length + 2).trim());
		const prev = before[before.length - 1];
		const next = after[0];
		const ordOf = (w?: string) =>
			w === undefined
				? null
				: (L.ORDINALS.find((o) => o.words.includes(w))?.n ?? null);
		const fromPrev = ordOf(prev) ?? num(prev);
		const rank = fromPrev ?? ordOf(next) ?? num(next);
		if (rank === null) continue;
		const rest =
			fromPrev !== null
				? [...before.slice(0, -1), ...after].join(" ")
				: [...before, ...after.slice(1)].join(" ");
		return { rank, rest };
	}
	return { rank: null, rest: text };
}

// ── Intent ─────────────────────────────────────────────────────────────────────────────────────

function detailField(text: string): L.DetailField | null {
	const order: L.DetailField[] = [
		"emd",
		"closing",
		"value",
		"buyer",
		"portal",
		"id",
		"all",
	];
	for (const f of order) if (hasAny(text, L.DETAIL_FIELDS[f])) return f;
	return null;
}

const isShort = (text: string, max = 4) => words(text).length <= max;

export function understand(raw: string, vocab: Vocabulary): Understood {
	const text = normalize(raw);
	const out = (intent: Intent): Understood => ({
		text: raw,
		normalized: text,
		intent,
	});
	if (!text) return out({ type: "unknown" });

	if (hasAny(text, ["demo"]) && hasAny(text, ["reset", "restart", "shuru"]))
		return out({ type: "reset_demo" });
	// The agent first: "isko rakh lo aur kaam shuru karo" keeps and starts in one change.
	if (hasAny(text, L.START_AGENT))
		return out({ type: "start_agent", ref: findRef(text, vocab) });
	// Module 2 and 3 next: their phrases overlap with simpler ones ("kar do", "wapas", "emd").
	if (hasAny(text, L.STATUS_EMD)) return out({ type: "status_emd" });
	if (hasAny(text, L.STATUS_RUNNING)) return out({ type: "status_running" });
	// "3 December ko kaun se tender band ho rahe hain?", "రేపు ఏ టెండర్లు ముగుస్తాయి?": one day's closings.
	const day = hasAny(text, L.CLOSING_WORDS) ? findDay(text) : null;
	if (
		day &&
		(day.kind !== "offset" || day.days > 0 || hasAny(text, L.WHICH_WORDS))
	)
		return out({ type: "closing_on", day });
	if (hasAny(text, L.STATUS_DEADLINES))
		return out({ type: "status_deadlines" });
	if (hasAny(text, L.SUBMITTED))
		return out({ type: "submitted", ref: findRef(text, vocab) });
	if (hasAny(text, L.SUBMIT_REQUEST)) return out({ type: "submit_request" });
	if (hasAny(text, L.LOST)) {
		const { rank, rest } = findRank(text);
		return out({ type: "lost", ref: findRef(rest, vocab), rank });
	}
	if (hasAny(text, L.WON))
		return out({
			type: "won",
			ref: findRef(text, vocab),
			amount: findAmounts(text)[0]?.value ?? null,
		});
	if (hasAny(text, L.APPROVE))
		return out({ type: "approve", ref: findRef(text, vocab) });
	if (hasAny(text, L.REJECT))
		return out({ type: "reject", ref: findRef(text, vocab) });
	if (hasAny(text, L.APPROVALS)) return out({ type: "approvals" });
	if (hasAny(text, L.ELIGIBLE))
		return out({ type: "eligibility", ref: findRef(text, vocab) });
	if (hasAny(text, L.NO_GO))
		return out({
			type: "decision",
			decision: "no_go",
			ref: findRef(text, vocab),
			reason: decisionReason(text, vocab),
		});
	if (hasAny(text, L.GO))
		return out({
			type: "decision",
			decision: "go",
			ref: findRef(text, vocab),
			reason: decisionReason(text, vocab),
		});

	if (hasAny(text, L.UNDO)) return out({ type: "undo" });
	if (hasAny(text, L.RESTORE))
		return out({ type: "restore", ref: findRef(text, vocab) });
	if (hasAny(text, L.NOT_FOR_US))
		return out({
			type: "not_for_us",
			ref: findRef(text, vocab),
			reason: findReason(text),
		});

	const firstWord = words(text)[0];
	const startsNo = L.NO.includes(firstWord) && words(text).length > 1;

	if (!startsNo && hasAny(text, L.KEEP) && !hasAny(text, L.VIEW_KEPT))
		return out({ type: "keep", ref: findRef(text, vocab) });
	if (hasAny(text, L.LAST_SEARCH)) return out({ type: "last_search" });
	if (hasAny(text, L.SEARCH_NOW)) return out({ type: "search_now" });
	if (hasAny(text, L.FILTER_CLEAR)) return out({ type: "filter_clear" });

	const profileChange =
		hasAny(text, PROFILE_WORK) || hasAny(text, PROFILE_LIMITS)
			? parseProfile(text)
			: null;
	if (profileChange && !hasAny(text, L.WHY))
		return out({ type: "profile_set", change: profileChange });
	if (hasAny(text, L.PROFILE_READ)) return out({ type: "profile_read" });

	if (hasAny(text, L.WHY))
		return out({ type: "why", ref: findRef(text, vocab) });
	if (hasAny(text, L.HELP)) return out({ type: "help" });
	if (isShort(text, 3) && hasAny(text, L.STOP)) return out({ type: "stop" });
	if (hasAny(text, L.SLOWER)) return out({ type: "slower" });
	if (hasAny(text, L.REPEAT)) return out({ type: "repeat" });

	// "nahi, 45 lakh" / "nahi, doosra wala": a correction of what is waiting for a yes (F9).
	if (startsNo) {
		const amount = findAmounts(text)[0]?.value ?? null;
		const ref = findRef(words(text).slice(1).join(" "), vocab);
		const reason = L.REASONS.some((r) => hasAny(text, r.words))
			? findReason(text)
			: null;
		if (amount !== null || ref || reason)
			return out({ type: "correct", amount, ref, reason });
	}

	// A no word anywhere in a short answer wins: "mat karo", "theek nahi", "ಸರಿ ಇಲ್ಲ", "haan nahi".
	// Nothing is saved without a clear yes (F6).
	if (isShort(text) && hasAny(text, L.NO)) return out({ type: "no" });
	if (isShort(text) && hasAny(text, L.YES)) return out({ type: "yes" });

	const field = detailField(text);
	const ref = findRef(text, vocab);
	const filter = parseFilter(text);
	const hasFilter = Object.keys(filter).length > 0;
	// "closing this week" narrows the list; "GHMC wale ki last date" asks about one tender.
	if (field && field !== "all" && (ref || !hasFilter))
		return out({ type: "detail", field, ref });
	if (hasFilter && !(field === "all" && ref))
		return out({ type: "filter", filter });

	if (
		hasAny(text, [
			"aur batao",
			"aur dikhao",
			"next",
			"more",
			"aage",
			"और बताओ",
			"ఇంకా చెప్పు",
			"ಇನ್ನೂ ಹೇಳಿ",
			"ಇನ್ನೂ ತೋರಿಸಿ",
		]) ||
		(isShort(text, 2) && hasAny(text, L.MORE))
	)
		return out({ type: "more" });

	// "doosre tender ke baare mein batao", "ಎರಡನೆಯ ಟೆಂಡರ್ ಬಗ್ಗೆ ಹೇಳಿ": about one tender, not the list.
	const aboutOne = field === "all" && ref !== null;
	if (
		hasAny(text, L.LIST) ||
		(!aboutOne &&
			hasAny(text, ["tender", "tenders"]) &&
			hasAny(text, [
				"batao",
				"dikhao",
				"kaun",
				"बताओ",
				"दिखाओ",
				"చెప్పు",
				"చూపించు",
				"ಹೇಳಿ",
				"ತೋರಿಸಿ",
				"read",
				"show",
				"what",
			]))
	)
		return out({ type: "list" });
	if (hasAny(text, L.BRIEFING)) return out({ type: "briefing" });

	if (ref) return out({ type: "detail", field: "all", ref });
	if (field === "all") return out({ type: "detail", field: "all", ref: null });

	return out({ type: "unknown" });
}

/** The buyer vocabulary from the tenders in play. */
export function vocabularyOf(
	tenders: Array<{ id: string; buyer_short: string; buyer_aliases: string[] }>,
): Vocabulary {
	return {
		buyers: tenders.map((t) => ({
			id: t.id,
			names: [t.buyer_short, ...t.buyer_aliases]
				.map((n) => normalize(n))
				.filter((n) => n.length >= 2),
		})),
	};
}
