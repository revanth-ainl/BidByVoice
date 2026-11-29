// The conversation: what was understood → what to say and show. Keeps the dialogue context (the list just
// read, the page, the tender in focus, a pending "which one?") and reads the demo state.
// Questions are answered at once. Changes (keep, not for us, restore, profile, undo, reset) are read back
// and applied only after a spoken yes (F6); "nahi, …" corrects what is waiting (F9).

import { eligibility, type PqItem } from "@/domain/eligibility";
import {
	applyFilter,
	DEFAULT_FILTER,
	type TenderFilter,
} from "@/domain/filters";
import { SAMPLE_CREDENTIALS } from "@/domain/sample";
import { reasons, scoreAll } from "@/domain/scoring";
import { isOpen } from "@/domain/today";
import type {
	ActivitySource,
	BidStatus,
	Language,
	ScoredTender,
	TenderStatus,
} from "@/domain/types";
import { type DayRef, dayFromToday, daysUntil } from "@/language/dates";
import type { DetailField } from "@/language/lexicon";
import { normalize } from "@/language/normalize";
import { findAmounts, plainNumbers } from "@/language/numbers";
import { SAMPLES, type SampleKey } from "@/language/samples";
import {
	amount,
	checkWords,
	day,
	daysLeft,
	joinList,
	listItem,
	tenderName,
} from "@/language/say";
import {
	findRank,
	findReason,
	type Intent,
	type Reason,
	type TenderRef,
	understand,
	vocabularyOf,
} from "@/language/understand";
import {
	type DemoState,
	getState,
	logActivity,
	markSeen,
	releaseHeldBack,
	setFilter,
} from "@/state/store";
import {
	apply,
	type Change,
	cancelled,
	mergeProfile,
	REASON_WORDS,
	readBack,
	reasonChoices,
	undoChange,
} from "./changes";

export type Reply = {
	text: string;
	/** Tenders to show as cards under the reply. */
	tenders: string[];
	/** What to offer next as sample buttons. */
	suggest: SampleKey[];
	/** Speak this reply (false for silent acknowledgements like "stop"). */
	speak: boolean;
	/** A change is waiting for a spoken yes: show Yes / No and listen for the answer (F6, F17). */
	confirm: boolean;
	/** Free answers to offer as buttons (reasons for "not for us"). */
	choices: string[];
	/** The demo was reset: the conversation starts again. */
	reset: boolean;
	/**
	 * What the bubble shows when the cards carry the details (lists). The full `text` is still spoken.
	 * Null: show `text`.
	 */
	display: string | null;
	/** The number of the first card, so the cards match "pehla / doosra". */
	numberFrom: number | null;
};

const PAGE = 3;
/** Below this, what was heard is too unsure to act on (F11). */
const MIN_CONFIDENCE = 0.4;

type Pending =
	| { kind: "which"; intent: Intent; options: string[] }
	| { kind: "confirm"; change: Change; heard: string; source: ActivitySource }
	| {
			kind: "ask_reason";
			tenderId: string;
			heard: string;
			source: ActivitySource;
	  }
	| {
			kind: "ask";
			what: "decision_reason" | "won_value" | "lost_rank";
			tenderId: string;
			decision?: "go" | "no_go";
			heard: string;
			source: ActivitySource;
	  }
	| null;

type Context = {
	/** Requests just read out, for "pehla approve karo" (C6). */
	requests: string[];
	/** The request last talked about. */
	request: string | null;
	list: string[];
	page: number;
	focus: string | null;
	pending: Pending;
	lastReply: Reply | null;
	unclear: number;
};

const ctx: Context = {
	requests: [],
	request: null,
	list: [],
	page: 0,
	focus: null,
	pending: null,
	lastReply: null,
	unclear: 0,
};

/** The tender opened on screen becomes "this one" for the next sentence (F4). */
export function setFocus(id: string) {
	ctx.focus = id;
}

export function resetContext() {
	ctx.requests = [];
	ctx.request = null;
	ctx.list = [];
	ctx.page = 0;
	ctx.focus = null;
	ctx.pending = null;
	ctx.lastReply = null;
	ctx.unclear = 0;
}

function reply(text: string, opts: Partial<Omit<Reply, "text">> = {}): Reply {
	return {
		text,
		tenders: opts.tenders ?? [],
		suggest: opts.suggest ?? [],
		speak: opts.speak ?? true,
		confirm: opts.confirm ?? false,
		choices: opts.choices ?? [],
		reset: opts.reset ?? false,
		display: opts.display ?? null,
		numberFrom: opts.numberFrom ?? null,
	};
}

/** Pick the phrase for the current language. */
function say(lang: Language, hi: string, te: string, kn: string, en: string) {
	return lang === "hi" ? hi : lang === "te" ? te : lang === "kn" ? kn : en;
}

function scored(s: DemoState): ScoredTender[] {
	return scoreAll(s.tenders, s.profile);
}

/** The list as the Tenders screen shows it; the active view with no band means Matched (C2). */
function currentList(s: DemoState): ScoredTender[] {
	const f: TenderFilter =
		s.filter.view === "active" && s.filter.bands.length === 0
			? { ...s.filter, bands: ["matched"] }
			: s.filter;
	const list = applyFilter(scored(s), f);
	// Closed tenders are never read out as new (F15); they still show on the Tenders screen.
	return f.view === "active" ? list.filter((t) => t.days_to_close >= 0) : list;
}

function byId(s: DemoState, id: string | null): ScoredTender | null {
	if (!id) return null;
	return scored(s).find((t) => t.id === id) ?? null;
}

// ── Reading lists (C2, F14) ────────────────────────────────────────────────────────────────────

function readPage(s: DemoState, lang: Language, intro: string): Reply {
	const all = ctx.list
		.map((id) => byId(s, id))
		.filter((t): t is ScoredTender => t !== null);
	const start = ctx.page * PAGE;
	const page = all.slice(start, start + PAGE);
	if (page.length === 0) {
		return reply(
			say(
				lang,
				"बस इतने ही थे। 'filter हटाओ' या 'नए tender ढूंढो' कह सकते हैं।",
				"ఇంతే ఉన్నాయి. 'అన్నీ చూపించు' అని చెప్పండి.",
				"ಇಷ್ಟೇ ಇದ್ದವು. 'ಎಲ್ಲವನ್ನೂ ತೋರಿಸಿ' ಅಥವಾ 'ಹೊಸ ಟೆಂಡರ್‌ಗಳನ್ನು ಹುಡುಕಿ' ಅನ್ನಿ.",
				"That's all of them. You can say 'clear filters' or 'search for new tenders'.",
			),
			{ suggest: ["clear", "briefing"] },
		);
	}
	markSeen(page.map((t) => t.id));
	ctx.focus = page[0].id;
	const lines = page.map((t, i) => listItem(t, start + i + 1, lang));
	const left = all.length - (start + page.length);
	const tail =
		left > 0
			? say(
					lang,
					`${left} और हैं। 'और बताओ' कहिए।`,
					`ఇంకా ${left} ఉన్నాయి. 'ఇంకా చెప్పు' అనండి.`,
					`ಇನ್ನೂ ${left} ಇವೆ. 'ಇನ್ನೂ ಹೇಳಿ' ಅನ್ನಿ.`,
					`${left} more. Say 'next'.`,
				)
			: "";
	return reply([intro, ...lines, tail].filter(Boolean).join(" "), {
		display:
			[intro, tail].filter(Boolean).join(" ") ||
			say(lang, "ये रहे:", "ఇవిగో:", "ಇಲ್ಲಿವೆ:", "Here they are:"),
		numberFrom: start + 1,
		tenders: page.map((t) => t.id),
		suggest: left > 0 ? ["more", "why", "keep"] : ["why", "keep", "not_for_us"],
	});
}

function startList(
	s: DemoState,
	lang: Language,
	intro: (n: number) => string,
): Reply {
	const list = currentList(s);
	ctx.list = list.map((t) => t.id);
	ctx.page = 0;
	if (list.length === 0) {
		return reply(
			say(
				lang,
				"इस filter में कोई tender नहीं है। 'filter हटाओ' कहिए।",
				"ఈ filterలో టెండర్లు లేవు. 'అన్నీ చూపించు' అనండి.",
				"ಈ filterನಲ್ಲಿ ಯಾವ ಟೆಂಡರ್ ಕೂಡ ಇಲ್ಲ. 'ಎಲ್ಲವನ್ನೂ ತೋರಿಸಿ' ಅನ್ನಿ.",
				"No tender fits that. Say 'clear filters'.",
			),
			{ suggest: ["clear"] },
		);
	}
	return readPage(s, lang, intro(list.length));
}

// ── Resolving "which tender" (F4, F5, F12) ─────────────────────────────────────────────────────

type Resolved =
	| { ok: true; tender: ScoredTender }
	| { ok: false; reply: Reply };

/** Which tenders a reference may mean, in order of preference: the matched list first, then our bids. */
type Scope = {
	groups: TenderStatus[][];
	accept?: (t: ScoredTender) => boolean;
};

const LIVE: Scope = { groups: [["new", "seen"], ["kept"]] };
const SET_ASIDE: Scope = { groups: [["not_for_us"]] };

/** Bids that can take a result (submitted, under evaluation). */
const AWAITING_RESULT: Scope = {
	groups: [["kept"]],
	accept: (t) =>
		t.bid?.bid_status === "submitted" ||
		t.bid?.bid_status === "under_evaluation",
};
/** Bids still being prepared (can be recorded as submitted). */
const PREPARING: Scope = {
	groups: [["kept"]],
	accept: (t) =>
		!t.bid ||
		![
			"submitted",
			"under_evaluation",
			"awarded",
			"lost",
			"cancelled",
			"no_go",
		].includes(t.bid.bid_status),
};

function inScope(t: ScoredTender, scope: Scope): boolean {
	return (
		scope.groups.some((g) => g.includes(t.status)) &&
		(scope.accept?.(t) ?? true)
	);
}

function askWhich(
	options: ScoredTender[],
	intent: Intent,
	lang: Language,
	head: string,
): Resolved {
	ctx.pending = { kind: "which", intent, options: options.map((t) => t.id) };
	const lines = options.slice(0, 6).map((t, i) => listItem(t, i + 1, lang));
	return {
		ok: false,
		reply: reply([head, ...lines].join(" "), {
			display: head,
			numberFrom: 1,
			tenders: options.slice(0, 6).map((t) => t.id),
		}),
	};
}

function resolve(
	s: DemoState,
	ref: TenderRef | null,
	intent: Intent,
	lang: Language,
	scope: Scope = LIVE,
): Resolved {
	const all = scored(s);
	const inList = ctx.list.length ? ctx.list : currentList(s).map((t) => t.id);
	const find = (id: string | undefined) => all.find((t) => t.id === id) ?? null;

	if (ref?.kind === "ordinal") {
		const t = find(inList[ref.n - 1]);
		if (t) return { ok: true, tender: t };
		return {
			ok: false,
			reply: reply(
				say(
					lang,
					`अभी सूची में ${ref.n} नंबर का tender नहीं है। पहले 'नए tender बताओ' कहिए।`,
					`జాబితాలో ${ref.n}వ టెండర్ లేదు. ముందు 'కొత్త టెండర్లు చెప్పు' అనండి.`,
					`ಪಟ್ಟಿಯಲ್ಲಿ ${ref.n}ನೇ ಟೆಂಡರ್ ಇಲ್ಲ. ಮೊದಲು 'ಹೊಸ ಟೆಂಡರ್‌ಗಳನ್ನು ಹೇಳಿ' ಅನ್ನಿ.`,
					`There is no number ${ref.n} in the list. Say 'read the new tenders' first.`,
				),
				{ suggest: ["list"] },
			),
		};
	}
	if (ref?.kind === "last") {
		const t = find(inList[inList.length - 1]);
		if (t) return { ok: true, tender: t };
	}
	if (ref?.kind === "buyer") {
		for (const group of scope.groups) {
			const active = all.filter(
				(t) =>
					ref.ids.includes(t.id) &&
					group.includes(t.status) &&
					(scope.accept?.(t) ?? true),
			);
			// Prefer the ones in the list just read; then the relevant ones.
			const listed = active.filter((t) => inList.includes(t.id));
			const pool = listed.length
				? listed
				: active.filter((t) => t.band !== "low" || t.status === "kept");
			const options = pool.length ? pool : active;
			if (options.length === 1) return { ok: true, tender: options[0] };
			if (options.length > 1)
				return askWhich(
					options,
					intent,
					lang,
					say(
						lang,
						`${ref.name.toUpperCase()} के ${options.length} tender हैं। कौन सा?`,
						`${ref.name.toUpperCase()}వి ${options.length} టెండర్లు ఉన్నాయి. ఏది?`,
						`${ref.name.toUpperCase()}ನ ${options.length} ಟೆಂಡರ್‌ಗಳಿವೆ. ಯಾವುದು?`,
						`There are ${options.length} ${ref.name.toUpperCase()} tenders. Which one?`,
					),
				);
		}
	}
	if (ref?.kind === "this" || ref === null) {
		const t = find(ctx.focus ?? undefined);
		if (t && inScope(t, scope)) return { ok: true, tender: t };
	}
	// Missing: one short question, never a guess (F12). Offer the candidates so "pehla" can answer.
	const listed = inList
		.map((id) => find(id))
		.filter((t): t is ScoredTender => !!t && inScope(t, scope));
	const candidates = listed.length
		? listed
		: all.filter((t) => inScope(t, scope));
	if (candidates.length && scope !== LIVE)
		return askWhich(
			candidates,
			intent,
			lang,
			say(
				lang,
				"कौन सा tender? नंबर या buyer का नाम बोलिए।",
				"ఏ టెండర్? నంబర్ లేదా buyer పేరు చెప్పండి.",
				"ಯಾವ ಟೆಂಡರ್? ನಂಬರ್ ಅಥವಾ buyer ಹೆಸರು ಹೇಳಿ.",
				"Which tender? Say the number or the buyer's name.",
			),
		);
	if (inList.length) ctx.pending = { kind: "which", intent, options: inList };
	return {
		ok: false,
		reply: reply(
			say(
				lang,
				"कौन सा tender? 'पहला', 'दूसरा' या buyer का नाम बोलिए।",
				"ఏ టెండర్? 'మొదటిది', 'రెండోది' లేదా buyer పేరు చెప్పండి.",
				"ಯಾವ ಟೆಂಡರ್? 'ಮೊದಲನೆಯದು', 'ಎರಡನೆಯದು' ಅಥವಾ buyer ಹೆಸರು ಹೇಳಿ.",
				"Which tender? Say 'the first one', 'the second one', or the buyer's name.",
			),
			{ suggest: ["list"] },
		),
	};
}

// ── Answers ────────────────────────────────────────────────────────────────────────────────────

function briefing(s: DemoState, lang: Language): Reply {
	const all = scored(s);
	const active = all.filter(
		(t) => (t.status === "new" || t.status === "seen") && t.days_to_close >= 0,
	);
	const newMatched = active.filter(
		(t) => t.status === "new" && t.band === "matched",
	);
	const soonest = active
		.filter((t) => t.band === "matched")
		.sort((a, b) => a.days_to_close - b.days_to_close)[0];
	const urgent = active.filter(
		(t) => t.band === "matched" && t.days_to_close < 3,
	).length;
	const corrigenda = active.filter((t) => t.corrigenda.length > 0).length;
	const waiting = pendingRequests(s).length;
	if (soonest) ctx.focus = soonest.id;

	const parts =
		lang === "hi"
			? [
					`आज ${newMatched.length} नए matched tender हैं।`,
					soonest
						? `सबसे जल्दी: ${tenderName(soonest, "hi")}, ${daysLeft(soonest.days_to_close, "hi")}, ${soonest.score}% match।`
						: "",
					urgent > 1 ? `${urgent} tender तीन दिन के अंदर बंद हो रहे हैं।` : "",
					corrigenda ? `${corrigenda} tender में corrigendum आया है।` : "",
					waiting ? `${waiting} approval आपका इंतज़ार कर रहे हैं।` : "",
					"सुनने के लिए कहिए 'नए tender बताओ'।",
				]
			: lang === "te"
				? [
						`ఈ రోజు ${newMatched.length} కొత్త matched టెండర్లు ఉన్నాయి.`,
						soonest
							? `త్వరగా ముగిసేది: ${tenderName(soonest, "te")}, ${daysLeft(soonest.days_to_close, "te")}, ${soonest.score}% match.`
							: "",
						corrigenda ? `${corrigenda} టెండర్‌లో corrigendum వచ్చింది.` : "",
						waiting ? `${waiting} approvals మీ కోసం వేచి ఉన్నాయి.` : "",
						"వినడానికి 'కొత్త టెండర్లు చెప్పు' అనండి.",
					]
				: lang === "kn"
					? [
							`ಇವತ್ತು ${newMatched.length} ಹೊಸ matched ಟೆಂಡರ್‌ಗಳಿವೆ.`,
							soonest
								? `ಬೇಗ ಮುಗಿಯುವುದು: ${tenderName(soonest, "kn")}, ${daysLeft(soonest.days_to_close, "kn")}, ${soonest.score}% match.`
								: "",
							urgent > 1 ? `${urgent} ಟೆಂಡರ್‌ಗಳು ಮೂರು ದಿನಗಳೊಳಗೆ ಮುಗಿಯುತ್ತವೆ.` : "",
							corrigenda ? `${corrigenda} ಟೆಂಡರ್‌ನಲ್ಲಿ corrigendum ಬಂದಿದೆ.` : "",
							waiting ? `${waiting} approvals ನಿಮಗಾಗಿ ಕಾಯುತ್ತಿವೆ.` : "",
							"ಕೇಳಲು 'ಹೊಸ ಟೆಂಡರ್‌ಗಳನ್ನು ಹೇಳಿ' ಅನ್ನಿ.",
						]
					: [
							`You have ${newMatched.length} new matched tenders today.`,
							soonest
								? `Closing soonest: ${tenderName(soonest, "en")}, ${daysLeft(soonest.days_to_close, "en")}, ${soonest.score}% match.`
								: "",
							urgent > 1 ? `${urgent} close within three days.` : "",
							corrigenda ? `${corrigenda} has a corrigendum.` : "",
							waiting ? `${waiting} approvals are waiting for you.` : "",
							"Say 'read the new tenders' to hear them.",
						];
	return reply(parts.filter(Boolean).join(" "), {
		tenders: soonest ? [soonest.id] : [],
		suggest: ["list", "about", "why"],
	});
}

function why(s: DemoState, t: ScoredTender, lang: Language): Reply {
	ctx.focus = t.id;
	const r = reasons(t);
	const good = r.passed.map((c) => checkWords(c, t, s.profile, lang));
	const bad = [...r.failed, ...r.unknown].map((c) =>
		checkWords(c, t, s.profile, lang),
	);
	const head = say(
		lang,
		`${tenderName(t, "hi")}: ${t.score}% match।`,
		`${tenderName(t, "te")}: ${t.score}% match.`,
		`${tenderName(t, "kn")}: ${t.score}% match.`,
		`${tenderName(t, "en")}: ${t.score}% match.`,
	);
	const plus = good.length
		? say(
				lang,
				`सही: ${joinList(good, "hi")}।`,
				`సరిపోయేవి: ${joinList(good, "te")}.`,
				`ಹೊಂದುವವು: ${joinList(good, "kn")}.`,
				`Matches: ${joinList(good, "en")}.`,
			)
		: "";
	const minus = bad.length
		? say(
				lang,
				`कमी: ${joinList(bad, "hi")}।`,
				`లోపాలు: ${joinList(bad, "te")}.`,
				`ಕೊರತೆಗಳು: ${joinList(bad, "kn")}.`,
				`Not matching: ${joinList(bad, "en")}.`,
			)
		: say(
				lang,
				"कोई कमी नहीं।",
				"లోపాలు లేవు.",
				"ಯಾವ ಕೊರತೆಯೂ ಇಲ್ಲ.",
				"Nothing against it.",
			);
	return reply([head, plus, minus].filter(Boolean).join(" "), {
		tenders: [t.id],
		suggest: ["about", "keep", "not_for_us"],
	});
}

function detail(t: ScoredTender, field: DetailField, lang: Language): Reply {
	ctx.focus = t.id;
	markSeen([t.id]);
	const name = tenderName(t, lang);
	const date = `${day(t.closing_at, lang)}, ${daysLeft(t.days_to_close, lang)}`;
	const text = (() => {
		switch (field) {
			case "emd":
				return say(
					lang,
					`${name} का EMD ${amount(t.emd, "hi")} है।`,
					`${name} EMD ${amount(t.emd, "te")}.`,
					`${name} EMD ${amount(t.emd, "kn")}.`,
					`The EMD for ${name} is ${amount(t.emd, "en")}.`,
				);
			case "value":
				return say(
					lang,
					`${name} की value ${amount(t.value, "hi")} है।`,
					`${name} విలువ ${amount(t.value, "te")}.`,
					`${name} ಮೌಲ್ಯ ${amount(t.value, "kn")}.`,
					`${name} is worth ${amount(t.value, "en")}.`,
				);
			case "closing":
				return say(
					lang,
					`${name} की last date: ${date}।`,
					`${name} చివరి తేదీ: ${date}.`,
					`${name} ಕೊನೆಯ ದಿನಾಂಕ: ${date}.`,
					`Last date for ${name}: ${date}.`,
				);
			case "buyer":
				return say(
					lang,
					`Buyer है ${t.authority}।`,
					`కొనుగోలుదారు ${t.authority}.`,
					`ಖರೀದಿದಾರರು ${t.authority}.`,
					`The buyer is ${t.authority}.`,
				);
			case "portal":
				return say(
					lang,
					`यह ${t.portal} portal पर है।`,
					`ఇది ${t.portal} portalలో ఉంది.`,
					`ಇದು ${t.portal} portalನಲ್ಲಿದೆ.`,
					`It is on the ${t.portal} portal.`,
				);
			case "id":
				return say(
					lang,
					`Tender number ${t.portal_tender_id} है।`,
					`టెండర్ నంబర్ ${t.portal_tender_id}.`,
					`ಟೆಂಡರ್ ನಂಬರ್ ${t.portal_tender_id}.`,
					`The tender number is ${t.portal_tender_id}.`,
				);
			default:
				return say(
					lang,
					`${t.title}। Buyer: ${t.authority}। Value ${amount(t.value, "hi")}, EMD ${amount(t.emd, "hi")}। Last date ${date}। ${t.portal} portal, ${t.score}% match।`,
					`${t.title}. కొనుగోలుదారు: ${t.authority}. విలువ ${amount(t.value, "te")}, EMD ${amount(t.emd, "te")}. చివరి తేదీ ${date}. ${t.portal} portal, ${t.score}% match.`,
					`${t.title}. ಖರೀದಿದಾರರು: ${t.authority}. ಮೌಲ್ಯ ${amount(t.value, "kn")}, EMD ${amount(t.emd, "kn")}. ಕೊನೆಯ ದಿನಾಂಕ ${date}. ${t.portal} portal, ${t.score}% match.`,
					`${t.title}. Buyer: ${t.authority}. Value ${amount(t.value, "en")}, EMD ${amount(t.emd, "en")}. Last date ${date}. On ${t.portal}, ${t.score}% match.`,
				);
		}
	})();
	return reply(text, {
		tenders: [t.id],
		suggest: ["why", "keep", "not_for_us"],
	});
}

function profileRead(s: DemoState, lang: Language): Reply {
	const p = s.profile;
	const range =
		p.value_min !== null && p.value_max !== null
			? `${amount(p.value_min, lang)} – ${amount(p.value_max, lang)}`
			: "—";
	return reply(
		say(
			lang,
			`${p.company_name}: काम ${joinList(p.keywords_include, "hi")}। नहीं करते: ${joinList(p.keywords_exclude, "hi") || "कुछ नहीं"}। States: ${joinList(p.states, "hi")}। Value ${range}। EMD ${p.emd_max ? amount(p.emd_max, "hi") : "—"} तक। कम से कम ${p.min_days_to_close} दिन बाकी हों।`,
			`${p.company_name}: పని ${joinList(p.keywords_include, "te")}. చేయనివి: ${joinList(p.keywords_exclude, "te") || "ఏమీ లేదు"}. రాష్ట్రాలు: ${joinList(p.states, "te")}. విలువ ${range}. EMD ${p.emd_max ? amount(p.emd_max, "te") : "—"} వరకు. కనీసం ${p.min_days_to_close} రోజులు ఉండాలి.`,
			`${p.company_name}: ಕೆಲಸ ${joinList(p.keywords_include, "kn")}. ಮಾಡದವು: ${joinList(p.keywords_exclude, "kn") || "ಏನೂ ಇಲ್ಲ"}. ರಾಜ್ಯಗಳು: ${joinList(p.states, "kn")}. ಮೌಲ್ಯ ${range}. EMD ${p.emd_max ? amount(p.emd_max, "kn") : "—"} ವರೆಗೆ. ಕನಿಷ್ಠ ${p.min_days_to_close} ದಿನ ಉಳಿದಿರಬೇಕು.`,
			`${p.company_name}: you do ${joinList(p.keywords_include, "en")}. Not: ${joinList(p.keywords_exclude, "en") || "nothing"}. States: ${joinList(p.states, "en")}. Value ${range}. EMD up to ${p.emd_max ? amount(p.emd_max, "en") : "—"}. At least ${p.min_days_to_close} days left.`,
		),
		{ suggest: ["briefing", "list"] },
	);
}

function help(lang: Language): Reply {
	return reply(
		say(
			lang,
			"आप कह सकते हैं: 'आज का bid हाल बताओ', 'नए tender बताओ', 'दूसरा वाला match क्यों है', 'GHMC वाले की EMD कितनी है', 'सिर्फ 50 लाख से ऊपर वाले', 'हमारी profile बताओ'।",
			"మీరు ఇలా చెప్పవచ్చు: 'ఈ రోజు బిడ్ సమాచారం చెప్పు', 'కొత్త టెండర్లు చెప్పు', 'రెండోది ఎందుకు సరిపోతుంది', 'మన profile చెప్పు'.",
			"ನೀವು ಹೀಗೆ ಹೇಳಬಹುದು: 'ಇವತ್ತಿನ ಬಿಡ್ ಮಾಹಿತಿ ಹೇಳಿ', 'ಹೊಸ ಟೆಂಡರ್‌ಗಳನ್ನು ಹೇಳಿ', 'ಎರಡನೆಯದು ಯಾಕೆ ಹೊಂದುತ್ತದೆ', 'GHMC ಟೆಂಡರ್ EMD ಎಷ್ಟು', '50 ಲಕ್ಷಕ್ಕಿಂತ ಮೇಲೆ ಮಾತ್ರ', 'ನಮ್ಮ profile ಹೇಳಿ'.",
			"You can say: 'what's today's bid update', 'read the new tenders', 'why is the second one a match', 'what is the EMD of the GHMC one', 'only above 50 lakh', 'read our profile'.",
		),
		{ suggest: ["briefing", "list", "why", "detail"] },
	);
}

function unclear(lang: Language): Reply {
	ctx.unclear += 1;
	if (ctx.unclear >= 2) {
		ctx.unclear = 0;
		return reply(
			say(
				lang,
				"माफ़ कीजिए, समझ नहीं आया। नीचे से कोई एक चुनिए, या फिर से बोलिए।",
				"క్షమించండి, అర్థం కాలేదు. కింద ఒకటి ఎంచుకోండి, లేదా మళ్ళీ చెప్పండి.",
				"ಕ್ಷಮಿಸಿ, ಅರ್ಥ ಆಗಲಿಲ್ಲ. ಕೆಳಗಿನಿಂದ ಒಂದನ್ನು ಆರಿಸಿ, ಅಥವಾ ಮತ್ತೆ ಹೇಳಿ.",
				"Sorry, I didn't get that. Pick one below, or say it again.",
			),
			{ suggest: ["briefing", "list", "why", "detail", "help"] },
		);
	}
	return reply(
		say(
			lang,
			"समझ नहीं आया। फिर से बोलिए?",
			"అర్థం కాలేదు. మళ్ళీ చెప్పండి?",
			"ಅರ್ಥ ಆಗಲಿಲ್ಲ. ಮತ್ತೆ ಹೇಳುತ್ತೀರಾ?",
			"I didn't catch that. Could you say it again?",
		),
		{ suggest: [] },
	);
}

// ── Module 2 and 3: eligibility, decisions, results, approvals, status ──────────────────────────

const STATUS_WORDS: Partial<Record<BidStatus, Record<Language, string>>> = {
	draft: { hi: "तैयारी में", te: "తయారీలో", kn: "ತಯಾರಿಯಲ್ಲಿದೆ", en: "being prepared" },
	details_complete: {
		hi: "तैयारी में",
		te: "తయారీలో",
		kn: "ತಯಾರಿಯಲ್ಲಿದೆ",
		en: "being prepared",
	},
	pq_fix_loop: {
		hi: "eligibility ठीक हो रही है",
		te: "అర్హత సరిచేస్తున్నాం",
		kn: "ಅರ್ಹತೆ ಸರಿಪಡಿಸುತ್ತಿದ್ದೇವೆ",
		en: "fixing eligibility",
	},
	pq_eligible: {
		hi: "eligible, तैयारी में",
		te: "అర్హత ఉంది, తయారీలో",
		kn: "ಅರ್ಹತೆ ಇದೆ, ತಯಾರಿಯಲ್ಲಿದೆ",
		en: "eligible, being prepared",
	},
	go: {
		hi: "Go, तैयारी में",
		te: "Go, తయారీలో",
		kn: "Go, ತಯಾರಿಯಲ್ಲಿದೆ",
		en: "Go, being prepared",
	},
	no_go: { hi: "No-Go", te: "No-Go", kn: "No-Go", en: "No-Go" },
	submitted: {
		hi: "submit हो गया",
		te: "submit అయింది",
		kn: "submit ಆಗಿದೆ",
		en: "submitted",
	},
	under_evaluation: {
		hi: "evaluation में",
		te: "పరిశీలనలో",
		kn: "ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ",
		en: "under evaluation",
	},
	awarded: { hi: "मिल गया", te: "వచ్చింది", kn: "ಸಿಕ್ಕಿದೆ", en: "won" },
	lost: { hi: "नहीं मिला", te: "రాలేదు", kn: "ಸಿಗಲಿಲ್ಲ", en: "lost" },
	cancelled: {
		hi: "buyer ने रद्द किया",
		te: "రద్దు అయింది",
		kn: "buyer ರದ್ದು ಮಾಡಿದ್ದಾರೆ",
		en: "cancelled by the buyer",
	},
};

function statusWords(t: ScoredTender, lang: Language): string {
	const st = t.bid?.bid_status ?? "draft";
	return STATUS_WORDS[st]?.[lang] ?? st;
}

function pqWords(item: PqItem, lang: Language): { what: string; fix: string } {
	const d = item.data;
	const a = (n: unknown) => amount(Number(n ?? 0), lang);
	switch (item.key) {
		case "turnover":
			return {
				what: say(
					lang,
					`औसत turnover ${a(d.need)} चाहिए, आपका ${a(d.have)} है`,
					`సగటు turnover ${a(d.need)} కావాలి, మీది ${a(d.have)}`,
					`ಸರಾಸರಿ turnover ${a(d.need)} ಬೇಕು, ನಿಮ್ಮದು ${a(d.have)}`,
					`average turnover of ${a(d.need)} is needed; yours is ${a(d.have)}`,
				),
				fix: say(
					lang,
					"consortium partner की turnover जोड़ें",
					"consortium partner turnover కలపండి",
					"consortium partner turnover ಸೇರಿಸಿ",
					"add a consortium partner's turnover",
				),
			};
		case "experience":
			return {
				what: say(
					lang,
					`similar काम का experience certificate कम है: एक काम ${a(d.need_one)} का या दो काम ${a(d.need_two)} के चाहिए${d.best ? `, आपका सबसे बड़ा ${a(d.best)} का है` : ", ऐसा कोई काम नहीं है"}`,
					`similar పని experience certificate సరిపోదు: ${a(d.need_one)} పని ఒకటి లేదా ${a(d.need_two)} పనులు రెండు కావాలి${d.best ? `, మీ పెద్దది ${a(d.best)}` : ", అలాంటి పని లేదు"}`,
					`similar ಕೆಲಸದ experience certificate ಸಾಲದು: ${a(d.need_one)} ಮೌಲ್ಯದ ಒಂದು ಕೆಲಸ ಅಥವಾ ${a(d.need_two)} ಮೌಲ್ಯದ ಎರಡು ಕೆಲಸಗಳು ಬೇಕು${d.best ? `, ನಿಮ್ಮ ದೊಡ್ಡದು ${a(d.best)}` : ", ಅಂಥ ಕೆಲಸ ಇಲ್ಲ"}`,
					`the similar-work experience certificate falls short: one work of ${a(d.need_one)} or two of ${a(d.need_two)} are needed${d.best ? `; your largest is ${a(d.best)}` : "; you have none"}`,
				),
				fix: say(
					lang,
					"pre-bid query में 50% के दो काम माँगें, या certificate वाले partner के साथ JV करें",
					"pre-bid queryలో 50% రెండు పనులు అడగండి, లేదా certificate ఉన్న partnerతో JV చేయండి",
					"pre-bid queryಯಲ್ಲಿ 50% ಮೌಲ್ಯದ ಎರಡು ಕೆಲಸಗಳನ್ನು ಒಪ್ಪಲು ಕೇಳಿ, ಅಥವಾ certificate ಇರುವ partner ಜೊತೆ JV ಮಾಡಿ",
					"ask in a pre-bid query to accept two works of 50%, or bid as a JV with a partner who has the certificate",
				),
			};
		case "oem":
			return {
				what: say(
					lang,
					`${d.subject} के OEM का authorisation letter नहीं है`,
					`${d.subject} OEM authorisation letter లేదు`,
					`${d.subject} OEM authorisation letter ಇಲ್ಲ`,
					`there is no OEM authorisation letter for ${d.subject}`,
				),
				fix: say(
					lang,
					"OEM से इस tender के लिए authorisation letter माँगें",
					"OEM నుండి ఈ టెండర్ కోసం authorisation letter అడగండి",
					"ಈ ಟೆಂಡರ್‌ಗಾಗಿ OEMನಿಂದ authorisation letter ಕೇಳಿ",
					"ask the OEM for an authorisation letter for this tender",
				),
			};
		case "iso":
			return {
				what: say(
					lang,
					"ISO 9001 certificate चाहिए",
					"ISO 9001 certificate కావాలి",
					"ISO 9001 certificate ಬೇಕು",
					"an ISO 9001 certificate is needed",
				),
				fix: say(
					lang,
					"certificate renew करवाएँ",
					"certificate renew చేయించండి",
					"certificate renew ಮಾಡಿಸಿ",
					"renew the certificate",
				),
			};
		case "office":
			return {
				what: say(
					lang,
					`${d.state} में service centre चाहिए, आपका office सिर्फ Telangana में है`,
					`${d.state}లో service centre కావాలి, మీ office Telanganaలో మాత్రమే`,
					`${d.state}ನಲ್ಲಿ service centre ಬೇಕು, ನಿಮ್ಮ office Telanganaದಲ್ಲಿ ಮಾತ್ರ ಇದೆ`,
					`a service centre in ${d.state} is needed; your office is only in Telangana`,
				),
				fix: say(
					lang,
					"award के 30 दिन में service centre खोलने का undertaking दें",
					"award అయిన 30 రోజుల్లో service centre తెరుస్తామని undertaking ఇవ్వండి",
					"award ಆದ 30 ದಿನಗಳಲ್ಲಿ service centre ತೆರೆಯುತ್ತೇವೆ ಎಂದು undertaking ಕೊಡಿ",
					"give an undertaking to open a service centre within 30 days of award",
				),
			};
		default:
			return {
				what: d.mse
					? say(
							lang,
							"MSE होने से EMD नहीं भरना पड़ेगा",
							"MSE కాబట్టి EMD కట్టనక్కర్లేదు",
							"MSE ಆಗಿರುವುದರಿಂದ EMD ಕಟ್ಟಬೇಕಿಲ್ಲ",
							"as an MSE you are exempt from the EMD",
						)
					: say(
							lang,
							`EMD ${a(d.emd)} भरना होगा`,
							`EMD ${a(d.emd)} కట్టాలి`,
							`EMD ${a(d.emd)} ಕಟ್ಟಬೇಕು`,
							`an EMD of ${a(d.emd)} is to be paid`,
						),
				fix: "",
			};
	}
}

function eligibilityReply(t: ScoredTender, lang: Language): Reply {
	ctx.focus = t.id;
	const e = eligibility(t, SAMPLE_CREDENTIALS);
	const emd = e.items.find((i) => i.key === "emd");
	const emdLine = emd ? pqWords(emd, lang).what : "";
	if (e.eligible) {
		return reply(
			say(
				lang,
				`हाँ, ${tenderName(t, "hi")} के लिए आप eligible हैं। Turnover, experience और बाकी शर्तें पूरी हैं। ${emdLine}।`,
				`అవును, ${tenderName(t, "te")}కి మీకు అర్హత ఉంది. Turnover, experience, ఇతర షరతులు సరిపోతాయి. ${emdLine}.`,
				`ಹೌದು, ${tenderName(t, "kn")}ಗೆ ನೀವು ಅರ್ಹರು. Turnover, experience ಮತ್ತು ಉಳಿದ ಷರತ್ತುಗಳು ಪೂರೈಸಿವೆ. ${emdLine}.`,
				`Yes, you are eligible for ${tenderName(t, "en")}. Turnover, experience and the other criteria are met. ${cap(emdLine)}.`,
			),
			{ tenders: [t.id], suggest: ["go", "keep", "why"] },
		);
	}
	const gaps = e.gaps.map((g, i) => {
		const w = pqWords(g, lang);
		return say(
			lang,
			`${i + 1}) ${w.what}। उपाय: ${w.fix}।`,
			`${i + 1}) ${w.what}. పరిష్కారం: ${w.fix}.`,
			`${i + 1}) ${w.what}. ಪರಿಹಾರ: ${w.fix}.`,
			`${i + 1}) ${cap(w.what)}. To close it: ${w.fix}.`,
		);
	});
	return reply(
		[
			say(
				lang,
				`अभी नहीं: ${tenderName(t, "hi")} में ${e.gaps.length} कमी है।`,
				`ఇప్పుడు కాదు: ${tenderName(t, "te")}లో ${e.gaps.length} లోపం ఉంది.`,
				`ಈಗಲ್ಲ: ${tenderName(t, "kn")}ನಲ್ಲಿ ${e.gaps.length} ಕೊರತೆ ಇದೆ.`,
				`Not yet: ${tenderName(t, "en")} has ${e.gaps.length} gap${e.gaps.length === 1 ? "" : "s"}.`,
			),
			...gaps,
			emdLine
				? say(
						lang,
						`${emdLine}।`,
						`${emdLine}.`,
						`${emdLine}.`,
						`${cap(emdLine)}.`,
					)
				: "",
		]
			.filter(Boolean)
			.join(" "),
		{ tenders: [t.id], suggest: ["go", "nogo", "pending"] },
	);
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function askFor(
	what: "decision_reason" | "won_value" | "lost_rank",
	t: ScoredTender,
	heard: string,
	source: ActivitySource,
	lang: Language,
	decision?: "go" | "no_go",
): Reply {
	ctx.pending = { kind: "ask", what, tenderId: t.id, decision, heard, source };
	ctx.focus = t.id;
	const text =
		what === "decision_reason"
			? say(
					lang,
					`${decision === "go" ? "Go" : "No-Go"}, किस वजह से?`,
					`${decision === "go" ? "Go" : "No-Go"}, ఏ కారణంతో?`,
					`${decision === "go" ? "Go" : "No-Go"}, ಯಾವ ಕಾರಣಕ್ಕೆ?`,
					`${decision === "go" ? "Go" : "No-Go"} for what reason?`,
				)
			: what === "won_value"
				? say(
						lang,
						`${tenderName(t, "hi")} कितने का मिला?`,
						`${tenderName(t, "te")} ఎంతకు వచ్చింది?`,
						`${tenderName(t, "kn")} ಎಷ್ಟಕ್ಕೆ ಸಿಕ್ಕಿತು?`,
						`At what value did you win ${tenderName(t, "en")}?`,
					)
				: say(
						lang,
						`${tenderName(t, "hi")} में हम कौन से नंबर पर रहे?`,
						`${tenderName(t, "te")}లో మనం ఎన్నో స్థానం?`,
						`${tenderName(t, "kn")}ನಲ್ಲಿ ನಾವು ಎಷ್ಟನೇ ಸ್ಥಾನದಲ್ಲಿದ್ದೆವು?`,
						`What was our rank in ${tenderName(t, "en")}?`,
					);
	return reply(text, { tenders: [t.id] });
}

function submitRefusal(lang: Language): Reply {
	return reply(
		say(
			lang,
			"मैं portal पर bid submit नहीं करता: वो आप अपने digital signature से करते हैं। Submit करने के बाद कहिए 'TGTS वाला submit हो गया', मैं लिख लूँगा।",
			"నేను portalలో bid submit చేయను: అది మీరు మీ digital signatureతో చేస్తారు. Submit చేశాక 'TGTS టెండర్ submit అయింది' అనండి, నేను రాసుకుంటాను.",
			"ನಾನು portalನಲ್ಲಿ bid submit ಮಾಡುವುದಿಲ್ಲ: ಅದನ್ನು ನೀವು ನಿಮ್ಮ digital signature ಬಳಸಿ ಮಾಡುತ್ತೀರಿ. Submit ಮಾಡಿದ ಮೇಲೆ 'TGTS ಟೆಂಡರ್ submit ಆಯಿತು' ಅನ್ನಿ, ನಾನು ಬರೆದುಕೊಳ್ಳುತ್ತೇನೆ.",
			"I never submit a bid on a portal: you do that with your digital signature. Once you have, say 'the TGTS tender is submitted' and I will record it.",
		),
		{ suggest: ["status"] },
	);
}

function pendingRequests(s: DemoState) {
	return s.requests.filter((r) => r.status === "pending");
}

function approvalsList(s: DemoState, lang: Language): Reply {
	const list = pendingRequests(s);
	ctx.requests = list.map((r) => r.id);
	ctx.request = list[0]?.id ?? null;
	if (!list.length)
		return reply(
			say(
				lang,
				"अभी कुछ भी आपका इंतज़ार नहीं कर रहा।",
				"ప్రస్తుతం మీ కోసం ఏదీ వేచి లేదు.",
				"ಈಗ ನಿಮಗಾಗಿ ಏನೂ ಕಾಯುತ್ತಿಲ್ಲ.",
				"Nothing is waiting for you right now.",
			),
			{ suggest: ["briefing", "status"] },
		);
	const ord = (n: number) =>
		say(
			lang,
			["पहला", "दूसरा", "तीसरा", "चौथा"][n] ?? `${n + 1}`,
			["మొదటిది", "రెండోది", "మూడోది", "నాలుగోది"][n] ?? `${n + 1}`,
			["ಮೊದಲನೆಯದು", "ಎರಡನೆಯದು", "ಮೂರನೆಯದು", "ನಾಲ್ಕನೆಯದು"][n] ?? `${n + 1}`,
			["First", "Second", "Third", "Fourth"][n] ?? `${n + 1}`,
		);
	const lines = list.map((r, i) => `${ord(i)}: ${r.ask[lang]}`);
	return reply(
		[
			say(
				lang,
				`${list.length} चीज़ें आपका इंतज़ार कर रही हैं।`,
				`${list.length} విషయాలు మీ కోసం వేచి ఉన్నాయి.`,
				`${list.length} ವಿಷಯಗಳು ನಿಮಗಾಗಿ ಕಾಯುತ್ತಿವೆ.`,
				`${list.length} requests are waiting for you.`,
			),
			...lines,
			say(
				lang,
				"कहिए 'पहला approve करो' या 'reject करो'।",
				"'మొదటిది ఆమోదించు' లేదా 'తిరస్కరించు' అనండి.",
				"'ಮೊದಲನೆಯದನ್ನು ಅನುಮೋದಿಸಿ' ಅಥವಾ 'ತಿರಸ್ಕರಿಸಿ' ಅನ್ನಿ.",
				"Say 'approve the first' or 'reject it'.",
			),
		].join(" "),
		{
			tenders: [...new Set(list.map((r) => r.tender_id))],
			suggest: ["approve", "reject"],
		},
	);
}

/** Which request "approve / reject" means: by position, by buyer, or the one last read. */
function resolveRequest(
	s: DemoState,
	ref: TenderRef | null,
): string | null | "many" {
	const list = pendingRequests(s);
	if (!list.length) return null;
	if (ref?.kind === "ordinal") return ctx.requests[ref.n - 1] ?? null;
	if (ref?.kind === "buyer") {
		const hits = list.filter((r) => ref.ids.includes(r.tender_id));
		if (hits.length === 1) return hits[0].id;
		if (hits.length > 1) return "many";
	}
	if (ctx.request && list.some((r) => r.id === ctx.request)) return ctx.request;
	return list.length === 1 ? list[0].id : "many";
}

function runningBids(s: DemoState, lang: Language): Reply {
	const done: BidStatus[] = ["lost", "cancelled", "awarded", "no_go"];
	const list = scored(s).filter(
		(t) => t.status === "kept" && !done.includes(t.bid?.bid_status ?? "draft"),
	);
	ctx.list = list.map((t) => t.id);
	ctx.page = 0;
	if (!list.length)
		return reply(
			say(
				lang,
				"अभी कोई bid नहीं चल रही।",
				"ప్రస్తుతం నడుస్తున్న బిడ్లు లేవు.",
				"ಈಗ ಯಾವ ಬಿಡ್ ಕೂಡ ನಡೆಯುತ್ತಿಲ್ಲ.",
				"No bids are running right now.",
			),
		);
	ctx.focus = list[0].id;
	const lines = list.map((t, i) =>
		say(
			lang,
			`${i + 1}) ${t.buyer_short}, ${t.title}: ${statusWords(t, "hi")}।`,
			`${i + 1}) ${t.buyer_short}, ${t.title}: ${statusWords(t, "te")}.`,
			`${i + 1}) ${t.buyer_short}, ${t.title}: ${statusWords(t, "kn")}.`,
			`${i + 1}) ${t.buyer_short}, ${t.title}: ${statusWords(t, "en")}.`,
		),
	);
	const head = say(
		lang,
		`${list.length} bid चल रही हैं।`,
		`${list.length} బిడ్లు నడుస్తున్నాయి.`,
		`${list.length} ಬಿಡ್‌ಗಳು ನಡೆಯುತ್ತಿವೆ.`,
		`${list.length} bids are running.`,
	);
	return reply([head, ...lines].join(" "), {
		display: head,
		numberFrom: 1,
		tenders: list.map((t) => t.id),
		suggest: ["submitted", "won", "lost"],
	});
}

/** "3 December ko kaun se tender band ho rahe hain?": the open tenders closing that day, or the next ones. */
function closingOn(s: DemoState, ref: DayRef, lang: Language): Reply {
	const days = daysUntil(ref);
	const iso = dayFromToday(days);
	const date = (l: Language) =>
		new Intl.DateTimeFormat(l === "en" ? "en-IN" : `${l}-IN`, {
			day: "numeric",
			month: "long",
			timeZone: "Asia/Kolkata",
		}).format(new Date(iso));
	const when = (l: Language) => {
		const w = {
			hi: ["आज", "कल", "परसों", `${date("hi")} को`],
			te: ["ఈ రోజు", "రేపు", "ఎల్లుండి", `${date("te")}న`],
			kn: ["ಇಂದು", "ನಾಳೆ", "ನಾಡಿದ್ದು", `${date("kn")}ರಂದು`],
			en: ["Today", "Tomorrow", "The day after tomorrow", `On ${date("en")}`],
		}[l];
		return days >= 0 && days <= 2 ? w[days] : w[3];
	};
	if (days < 0)
		return reply(
			say(
				lang,
				`${date("hi")} निकल चुका है। आगे की deadlines के लिए पूछिए “Is hafte kaun si deadline hai?”`,
				`${date("te")} గడిచిపోయింది. రాబోయే గడువుల కోసం “ఈ వారం గడువులు ఏవి?” అని అడగండి.`,
				`${date("kn")} ಕಳೆದುಹೋಗಿದೆ. ಮುಂದಿನ ಗಡುವುಗಳಿಗೆ “ಈ ವಾರದ ಗಡುವುಗಳು ಯಾವುವು?” ಎಂದು ಕೇಳಿ.`,
				`${date("en")} has passed. Ask “Which deadlines are this week?” for what is coming.`,
			),
			{ suggest: ["deadlines"] },
		);
	const open = scored(s).filter(isOpen);
	const list = open
		.filter((t) => t.days_to_close === days)
		.sort((a, b) => b.score - a.score);
	ctx.list = list.map((t) => t.id);
	ctx.page = 0;
	if (!list.length) {
		const next = open
			.filter((t) => t.days_to_close > days)
			.sort((a, b) => a.days_to_close - b.days_to_close)[0];
		const after = next
			? say(
					lang,
					` अगला: ${day(next.closing_at, "hi")}, ${next.buyer_short} का ${next.title}।`,
					` తర్వాతిది: ${day(next.closing_at, "te")}, ${next.buyer_short} ${next.title}.`,
					` ಮುಂದಿನದು: ${day(next.closing_at, "kn")}, ${next.buyer_short} ${next.title}.`,
					` The next: ${next.buyer_short}, ${next.title}, on ${day(next.closing_at, "en")}.`,
				)
			: "";
		if (next) ctx.focus = next.id;
		return reply(
			say(
				lang,
				`${when("hi")} कोई tender बंद नहीं हो रहा।`,
				`${when("te")} ఏ టెండర్ ముగియడం లేదు.`,
				`${when("kn")} ಯಾವ ಟೆಂಡರ್ ಕೂಡ ಮುಗಿಯುತ್ತಿಲ್ಲ.`,
				`${when("en")}, no tender closes.`,
			) + after,
			{ tenders: next ? [next.id] : [], suggest: ["deadlines", "about"] },
		);
	}
	ctx.focus = list[0].id;
	const lines = list.map((t, i) => {
		const ours = t.status === "kept";
		return say(
			lang,
			`${i + 1}) ${t.buyer_short}, ${t.title}${ours ? " (हमारा bid)" : ""}।`,
			`${i + 1}) ${t.buyer_short}, ${t.title}${ours ? " (మన బిడ్)" : ""}.`,
			`${i + 1}) ${t.buyer_short}, ${t.title}${ours ? " (ನಮ್ಮ ಬಿಡ್)" : ""}.`,
			`${i + 1}) ${t.buyer_short}, ${t.title}${ours ? " (our bid)" : ""}.`,
		);
	});
	const n = list.length;
	const head = say(
		lang,
		`${when("hi")} ${n} tender बंद ${n === 1 ? "हो रहा है" : "हो रहे हैं"}।`,
		`${when("te")} ${n} టెండర్${n === 1 ? "" : "లు"} ముగుస్తు${n === 1 ? "ంది" : "న్నాయి"}.`,
		`${when("kn")} ${n} ಟೆಂಡರ್ ಮುಗಿಯುತ್ತ${n === 1 ? "ದೆ" : "ವೆ"}.`,
		`${when("en")}, ${n} tender${n === 1 ? " closes" : "s close"}.`,
	);
	return reply([head, ...lines].join(" "), {
		display: head,
		numberFrom: 1,
		tenders: list.slice(0, 6).map((t) => t.id),
		suggest: ["about", "eligible"],
	});
}

function deadlines(s: DemoState, lang: Language): Reply {
	const list = scored(s)
		.filter(
			(t) =>
				t.days_to_close >= 0 &&
				t.days_to_close <= 7 &&
				((t.status === "kept" &&
					![
						"submitted",
						"under_evaluation",
						"awarded",
						"lost",
						"cancelled",
						"no_go",
					].includes(t.bid?.bid_status ?? "draft")) ||
					((t.status === "new" || t.status === "seen") &&
						t.band === "matched")),
		)
		.sort((a, b) => a.days_to_close - b.days_to_close);
	ctx.list = list.map((t) => t.id);
	ctx.page = 0;
	if (!list.length)
		return reply(
			say(
				lang,
				"इस हफ़्ते कोई deadline नहीं है।",
				"ఈ వారం గడువులు లేవు.",
				"ಈ ವಾರ ಯಾವ ಗಡುವೂ ಇಲ್ಲ.",
				"No deadlines this week.",
			),
		);
	ctx.focus = list[0].id;
	const lines = list.map((t, i) => {
		const ours = t.status === "kept";
		return say(
			lang,
			`${i + 1}) ${t.buyer_short}, ${t.title}: ${day(t.closing_at, "hi")}, ${daysLeft(t.days_to_close, "hi")}${ours ? " (हमारा bid)" : ""}।`,
			`${i + 1}) ${t.buyer_short}, ${t.title}: ${day(t.closing_at, "te")}, ${daysLeft(t.days_to_close, "te")}${ours ? " (మన బిడ్)" : ""}.`,
			`${i + 1}) ${t.buyer_short}, ${t.title}: ${day(t.closing_at, "kn")}, ${daysLeft(t.days_to_close, "kn")}${ours ? " (ನಮ್ಮ ಬಿಡ್)" : ""}.`,
			`${i + 1}) ${t.buyer_short}, ${t.title}: ${day(t.closing_at, "en")}, ${daysLeft(t.days_to_close, "en")}${ours ? " (our bid)" : ""}.`,
		);
	});
	const head = say(
		lang,
		`इस हफ़्ते ${list.length} deadline हैं।`,
		`ఈ వారం ${list.length} గడువులు.`,
		`ಈ ವಾರ ${list.length} ಗಡುವುಗಳಿವೆ.`,
		`${list.length} deadlines this week.`,
	);
	return reply([head, ...lines].join(" "), {
		display: head,
		numberFrom: 1,
		tenders: list.slice(0, 6).map((t) => t.id),
		suggest: ["about", "eligible"],
	});
}

function emdDue(s: DemoState, lang: Language): Reply {
	const bids = scored(s).filter(
		(t) => t.status === "kept" && t.bid?.emd_paid && !t.bid.emd_returned,
	);
	const due = bids.filter(
		(t) => t.bid?.result === "lost" || t.bid?.result === "cancelled",
	);
	const locked = bids.filter((t) => t.bid?.result === "awaiting");
	const sum = (l: ScoredTender[]) => l.reduce((n, t) => n + t.emd, 0);
	ctx.list = due.map((t) => t.id);
	ctx.page = 0;
	const lines = due.map((t, i) =>
		say(
			lang,
			`${i + 1}) ${t.buyer_short}, ${t.title}: ${amount(t.emd, "hi")} (${statusWords(t, "hi")})।`,
			`${i + 1}) ${t.buyer_short}, ${t.title}: ${amount(t.emd, "te")} (${statusWords(t, "te")}).`,
			`${i + 1}) ${t.buyer_short}, ${t.title}: ${amount(t.emd, "kn")} (${statusWords(t, "kn")}).`,
			`${i + 1}) ${t.buyer_short}, ${t.title}: ${amount(t.emd, "en")} (${statusWords(t, "en")}).`,
		),
	);
	const head = due.length
		? say(
				lang,
				`${due.length} EMD वापस आने हैं, कुल ${amount(sum(due), "hi")}।`,
				`${due.length} EMDలు తిరిగి రావాలి, మొత్తం ${amount(sum(due), "te")}.`,
				`${due.length} EMDಗಳು ವಾಪಸ್ ಬರಬೇಕು, ಒಟ್ಟು ${amount(sum(due), "kn")}.`,
				`${due.length} EMDs are due back, ${amount(sum(due), "en")} in all.`,
			)
		: say(
				lang,
				"अभी कोई EMD वापस आना बाकी नहीं।",
				"తిరిగి రావాల్సిన EMDలు లేవు.",
				"ವಾಪಸ್ ಬರಬೇಕಾದ EMD ಯಾವುದೂ ಇಲ್ಲ.",
				"No EMD is due back right now.",
			);
	const tail = locked.length
		? say(
				lang,
				`${locked.length} bid के result का इंतज़ार है, उनमें ${amount(sum(locked), "hi")} EMD लगा है।`,
				`${locked.length} బిడ్ల ఫలితం కోసం వేచి ఉంది, వాటిలో ${amount(sum(locked), "te")} EMD ఉంది.`,
				`${locked.length} ಬಿಡ್‌ಗಳ ಫಲಿತಾಂಶಕ್ಕೆ ಕಾಯುತ್ತಿದ್ದೇವೆ, ಅವುಗಳಲ್ಲಿ ${amount(sum(locked), "kn")} EMD ಇದೆ.`,
				`${amount(sum(locked), "en")} more is held in ${locked.length} bids awaiting results.`,
			)
		: "";
	return reply([head, ...lines, tail].filter(Boolean).join(" "), {
		display: [head, tail].filter(Boolean).join(" "),
		numberFrom: due.length ? 1 : null,
		tenders: due.map((t) => t.id),
		suggest: ["status", "briefing"],
	});
}

// ── Changes (F6, F9, C2, C10, C13) ─────────────────────────────────────────────────────────────

/** Read a change back and wait for the yes. */
function propose(
	change: Change,
	heard: string,
	source: ActivitySource,
	lang: Language,
	tenders: string[] = [],
): Reply {
	ctx.pending = { kind: "confirm", change, heard, source };
	if ("tenderId" in change) ctx.focus = change.tenderId;
	return reply(readBack(change, lang), {
		tenders: tenders.length
			? tenders
			: "tenderId" in change
				? [change.tenderId]
				: [],
		suggest: ["yes", "no"],
		confirm: true,
	});
}

/** A spoken reason for "not for us": one of the listed words, a known phrase, or the words themselves. */
function reasonFrom(text: string): Reason {
	const n = normalize(text);
	for (const [code, words] of Object.entries(REASON_WORDS))
		for (const w of Object.values(words))
			if (normalize(w) === n)
				return { code: code as Reason["code"], comment: null };
	return findReason(n) ?? { code: "other", comment: text.trim() };
}

function askReason(
	t: ScoredTender,
	heard: string,
	source: ActivitySource,
	lang: Language,
): Reply {
	ctx.pending = { kind: "ask_reason", tenderId: t.id, heard, source };
	ctx.focus = t.id;
	return reply(
		say(
			lang,
			`${tenderName(t, "hi")} किस वजह से हमारे लिए नहीं है?`,
			`${tenderName(t, "te")} ఏ కారణంతో మనకు వద్దు?`,
			`${tenderName(t, "kn")} ಯಾವ ಕಾರಣಕ್ಕೆ ನಮಗೆ ಬೇಡ?`,
			`Why is ${tenderName(t, "en")} not for us?`,
		),
		{ tenders: [t.id], choices: reasonChoices(lang) },
	);
}

function searchNow(
	text: string,
	source: ActivitySource,
	lang: Language,
): Reply {
	const found = releaseHeldBack();
	const s = getState();
	const fresh = scoreAll(s.tenders, s.profile)
		.filter((t) => found.includes(t.id))
		.sort((a, b) => b.score - a.score);
	const matched = fresh.filter((t) => t.band === "matched");
	logActivity({
		heard: text,
		source,
		action: found.length
			? `Searched now: ${found.length} new tenders found, ${matched.length} matched`
			: "Searched now: nothing new",
	});
	if (!fresh.length)
		return reply(
			say(
				lang,
				"Search पूरी हुई। कोई नया tender नहीं मिला।",
				"Search పూర్తయింది. కొత్త టెండర్లు లేవు.",
				"Search ಮುಗಿಯಿತು. ಹೊಸ ಟೆಂಡರ್ ಏನೂ ಸಿಗಲಿಲ್ಲ.",
				"Search done. Nothing new found.",
			),
			{ suggest: ["list", "briefing"] },
		);
	ctx.list = fresh.map((t) => t.id);
	ctx.page = 0;
	ctx.focus = fresh[0].id;
	return readPage(
		getState(),
		lang,
		say(
			lang,
			`Search पूरी हुई। ${fresh.length} नए tender मिले, ${matched.length} matched।`,
			`Search పూర్తయింది. ${fresh.length} కొత్త టెండర్లు, ${matched.length} matched.`,
			`Search ಮುಗಿಯಿತು. ${fresh.length} ಹೊಸ ಟೆಂಡರ್‌ಗಳು ಸಿಕ್ಕಿವೆ, ${matched.length} matched.`,
			`Search done. ${fresh.length} new tenders found, ${matched.length} matched.`,
		),
	);
}

/** "nahi, 45 lakh" / "nahi, doosra wala" / "nahi, value zyada hai": change what is waiting, read it again. */
function correct(
	pending: Extract<Pending, { kind: "confirm" }>,
	intent: Extract<Intent, { type: "correct" }>,
	text: string,
	s: DemoState,
	lang: Language,
): Reply | null {
	const c = pending.change;
	if (c.kind === "profile" && intent.amount !== null) {
		const n = normalize(text);
		const change = { ...c.change };
		if (n.includes("emd")) change.emd_max = intent.amount;
		else if (/min|upar|above|kam se kam|से ऊपर/.test(n))
			change.value_min = intent.amount;
		else if (change.value_max !== undefined || change.value_min === undefined)
			change.value_max = intent.amount;
		else change.value_min = intent.amount;
		return propose(
			{ kind: "profile", change },
			pending.heard,
			pending.source,
			lang,
		);
	}
	if (
		(c.kind === "keep" || c.kind === "not_for_us" || c.kind === "restore") &&
		intent.ref
	) {
		const scope = c.kind === "restore" ? SET_ASIDE : LIVE;
		const r = resolve(s, intent.ref, { type: "unknown" }, lang, scope);
		if (!r.ok) return r.reply;
		return propose(
			{ ...c, tenderId: r.tender.id },
			pending.heard,
			pending.source,
			lang,
		);
	}
	if (c.kind === "not_for_us" && intent.reason)
		return propose(
			{ ...c, reason: intent.reason },
			pending.heard,
			pending.source,
			lang,
		);
	return null;
}

// ── Entry point ────────────────────────────────────────────────────────────────────────────────

/** Understand one sentence and answer it. `confidence` comes from speech; taps and typing are 1. */
export function respond(
	text: string,
	confidence = 1,
	source: ActivitySource = "voice",
): { intent: Intent; reply: Reply } {
	const s = getState();
	const lang = s.language;
	const vocab = vocabularyOf(s.tenders.filter((t) => !t.held_back));
	let { intent } = understand(text, vocab);

	if (confidence < MIN_CONFIDENCE) {
		const r = unclear(lang);
		return { intent: { type: "unknown" }, reply: r };
	}

	// A change is waiting for yes / no (F6), or a correction of it (F9). Anything else drops it unsaved.
	if (ctx.pending?.kind === "confirm") {
		const pending = ctx.pending;
		if (intent.type === "yes") {
			ctx.pending = null;
			const done = apply(pending.change, pending.heard, pending.source, lang);
			if (pending.change.kind === "reset") resetContext();
			const out = reply(done, {
				suggest: ["list", "briefing", "undo"],
				reset: pending.change.kind === "reset",
				tenders: "tenderId" in pending.change ? [pending.change.tenderId] : [],
			});
			ctx.lastReply = out;
			return { intent, reply: out };
		}
		if (intent.type === "no") {
			ctx.pending = null;
			return {
				intent,
				reply: reply(cancelled(lang), { suggest: ["list", "briefing"] }),
			};
		}
		if (intent.type === "correct") {
			const r = correct(pending, intent, text, s, lang);
			if (r) return { intent, reply: r };
		}
		ctx.pending = null;
	}

	// Waiting for the reason of "not for us": whatever is said is the reason, unless it is "no".
	if (ctx.pending?.kind === "ask_reason") {
		const pending = ctx.pending;
		ctx.pending = null;
		if (intent.type === "no" || intent.type === "stop")
			return { intent, reply: reply(cancelled(lang), { suggest: ["list"] }) };
		const isQuestion = [
			"briefing",
			"list",
			"more",
			"help",
			"filter_clear",
		].includes(intent.type);
		if (!isQuestion) {
			const reason =
				intent.type === "not_for_us" && intent.reason
					? intent.reason
					: reasonFrom(text);
			return {
				intent,
				reply: propose(
					{ kind: "not_for_us", tenderId: pending.tenderId, reason },
					pending.heard,
					pending.source,
					lang,
				),
			};
		}
	}

	// Waiting for a decision's reason (F7), a won value or our rank (F12).
	if (ctx.pending?.kind === "ask") {
		const pending = ctx.pending;
		ctx.pending = null;
		if (intent.type === "no" || intent.type === "stop")
			return { intent, reply: reply(cancelled(lang), { suggest: ["status"] }) };
		const n = normalize(text);
		if (pending.what === "decision_reason") {
			const reason =
				intent.type === "decision" && intent.reason
					? intent.reason
					: text.trim();
			return {
				intent,
				reply: propose(
					{
						kind: "decision",
						tenderId: pending.tenderId,
						decision: pending.decision ?? "go",
						reason,
					},
					pending.heard,
					pending.source,
					lang,
				),
			};
		}
		if (pending.what === "won_value") {
			const value = findAmounts(n)[0]?.value ?? null;
			if (value !== null)
				return {
					intent,
					reply: propose(
						{ kind: "won", tenderId: pending.tenderId, value },
						pending.heard,
						pending.source,
						lang,
					),
				};
		}
		if (pending.what === "lost_rank") {
			const rank =
				findRank(n).rank ??
				plainNumbers(n)[0]?.value ??
				(intent.type === "detail" && intent.ref?.kind === "ordinal"
					? intent.ref.n
					: null);
			if (rank !== null)
				return {
					intent,
					reply: propose(
						{ kind: "lost", tenderId: pending.tenderId, rank },
						pending.heard,
						pending.source,
						lang,
					),
				};
		}
		const t = byId(s, pending.tenderId);
		if (t)
			return {
				intent,
				reply: askFor(
					pending.what,
					t,
					pending.heard,
					pending.source,
					lang,
					pending.decision,
				),
			};
	}

	// Answering "which one?": an ordinal or buyer picks among the options, then the question continues.
	if (ctx.pending?.kind === "which") {
		const pending = ctx.pending;
		const ref = "ref" in intent ? intent.ref : null;
		const byBuyer =
			ref?.kind === "buyer"
				? pending.options.filter((id) => ref.ids.includes(id))
				: [];
		const picked =
			ref?.kind === "ordinal"
				? pending.options[ref.n - 1]
				: byBuyer.length === 1
					? byBuyer[0]
					: undefined;
		if (picked) {
			ctx.focus = picked;
			ctx.pending = null;
			intent = { ...pending.intent, ref: { kind: "this" } } as Intent;
		} else if (intent.type === "no") {
			ctx.pending = null;
		} else {
			ctx.pending = null;
		}
	}

	const out = ((): Reply => {
		switch (intent.type) {
			case "briefing":
				return briefing(s, lang);
			case "list":
				if (s.filter.view !== "active" || s.filter.bands.length === 0)
					setFilter((f) => ({ ...f, view: "active", bands: ["matched"] }));
				return startList(getState(), lang, (n) =>
					say(
						lang,
						`${n} matched tender हैं, सबसे अच्छे पहले।`,
						`${n} matched టెండర్లు, మంచివి ముందు.`,
						`${n} matched ಟೆಂಡರ್‌ಗಳು, ಉತ್ತಮವಾದವು ಮೊದಲು.`,
						`${n} matched tenders, best first.`,
					),
				);
			case "more":
				if (!ctx.list.length)
					return startList(s, lang, (n) =>
						say(
							lang,
							`${n} tender हैं।`,
							`${n} టెండర్లు.`,
							`${n} ಟೆಂಡರ್‌ಗಳಿವೆ.`,
							`${n} tenders.`,
						),
					);
				ctx.page += 1;
				return readPage(s, lang, "");
			case "why": {
				const r = resolve(s, intent.ref, intent, lang);
				return r.ok ? why(s, r.tender, lang) : r.reply;
			}
			case "detail": {
				const r = resolve(s, intent.ref, intent, lang);
				return r.ok ? detail(r.tender, intent.field, lang) : r.reply;
			}
			case "filter":
				setFilter((f) => ({
					...f,
					...intent.filter,
					view: intent.filter.view ?? f.view,
				}));
				return startList(getState(), lang, (n) =>
					say(
						lang,
						`इस filter में ${n} tender हैं।`,
						`ఈ filterలో ${n} టెండర్లు.`,
						`ಈ filterನಲ್ಲಿ ${n} ಟೆಂಡರ್‌ಗಳಿವೆ.`,
						`${n} tenders fit.`,
					),
				);
			case "filter_clear":
				setFilter(() => ({ ...DEFAULT_FILTER, bands: ["matched"] }));
				return startList(getState(), lang, (n) =>
					say(
						lang,
						`Filter हटा दिया। ${n} matched tender हैं।`,
						`Filter తీసేశాను. ${n} matched టెండర్లు.`,
						`Filter ತೆಗೆದೆ. ${n} matched ಟೆಂಡರ್‌ಗಳಿವೆ.`,
						`Filters cleared. ${n} matched tenders.`,
					),
				);
			case "profile_read":
				return profileRead(s, lang);
			case "last_search":
				return reply(
					s.last_search_at
						? say(
								lang,
								`पिछली search ${day(s.last_search_at, "hi")} को हुई थी।`,
								`చివరి search ${day(s.last_search_at, "te")}.`,
								`ಕೊನೆಯ search ${day(s.last_search_at, "kn")} ರಂದು ನಡೆಯಿತು.`,
								`The last search ran on ${day(s.last_search_at, "en")}.`,
							)
						: say(
								lang,
								"अभी तक कोई search नहीं हुई।",
								"ఇంకా search జరగలేదు.",
								"ಇನ್ನೂ ಯಾವ search ಕೂಡ ನಡೆದಿಲ್ಲ.",
								"No search has run yet.",
							),
				);
			case "help":
				return help(lang);
			case "repeat":
				return ctx.lastReply ?? help(lang);
			case "slower":
				return { ...(ctx.lastReply ?? help(lang)), speak: true };
			case "stop":
				return reply("", { speak: false });
			case "keep": {
				const r = resolve(s, intent.ref, intent, lang);
				if (!r.ok) return r.reply;
				if (r.tender.status === "kept")
					return reply(
						say(
							lang,
							`${tenderName(r.tender, "hi")} पहले से Our tenders में है।`,
							`${tenderName(r.tender, "te")} ఇప్పటికే Our tendersలో ఉంది.`,
							`${tenderName(r.tender, "kn")} ಈಗಾಗಲೇ Our tendersನಲ್ಲಿದೆ.`,
							`${tenderName(r.tender, "en")} is already in Our tenders.`,
						),
						{ tenders: [r.tender.id], suggest: ["list"] },
					);
				return propose(
					{ kind: "keep", tenderId: r.tender.id },
					text,
					source,
					lang,
				);
			}
			case "not_for_us": {
				const r = resolve(s, intent.ref, intent, lang);
				if (!r.ok) return r.reply;
				if (!intent.reason) return askReason(r.tender, text, source, lang);
				return propose(
					{ kind: "not_for_us", tenderId: r.tender.id, reason: intent.reason },
					text,
					source,
					lang,
				);
			}
			case "restore": {
				const r = resolve(s, intent.ref, intent, lang, SET_ASIDE);
				if (!r.ok) {
					const aside = scored(s).filter((t) => t.status === "not_for_us");
					if (aside.length === 1 && !intent.ref)
						return propose(
							{ kind: "restore", tenderId: aside[0].id },
							text,
							source,
							lang,
						);
					if (!aside.length)
						return reply(
							say(
								lang,
								"कोई tender हटाया हुआ नहीं है।",
								"పక్కన పెట్టిన టెండర్లు లేవు.",
								"ಪಕ್ಕಕ್ಕಿಟ್ಟ ಟೆಂಡರ್ ಯಾವುದೂ ಇಲ್ಲ.",
								"No tender has been set aside.",
							),
						);
					return r.reply;
				}
				return propose(
					{ kind: "restore", tenderId: r.tender.id },
					text,
					source,
					lang,
				);
			}
			case "profile_set": {
				const change = mergeProfile(s.profile, intent.change);
				if (Object.keys(change).length === 0)
					return reply(
						say(
							lang,
							"Profile में यह पहले से है। 'हमारी profile बताओ' कहकर सुन सकते हैं।",
							"Profileలో ఇది ఇప్పటికే ఉంది. 'మన profile చెప్పు' అని వినవచ్చు.",
							"Profileನಲ್ಲಿ ಇದು ಈಗಾಗಲೇ ಇದೆ. 'ನಮ್ಮ profile ಹೇಳಿ' ಎಂದು ಕೇಳಬಹುದು.",
							"The profile already says that. Say 'read our profile' to hear it.",
						),
						{ suggest: ["profile"] },
					);
				return propose({ kind: "profile", change }, text, source, lang);
			}
			case "search_now":
				return searchNow(text, source, lang);
			case "undo": {
				const change = undoChange();
				if (!change)
					return reply(
						say(
							lang,
							"वापस करने को कुछ नहीं है।",
							"వెనక్కి తీసుకోవడానికి ఏమీ లేదు.",
							"ವಾಪಸ್ ಮಾಡಲು ಏನೂ ಇಲ್ಲ.",
							"There is nothing to undo.",
						),
					);
				return propose(change, text, source, lang);
			}
			case "eligibility": {
				const r = resolve(s, intent.ref, intent, lang);
				return r.ok ? eligibilityReply(r.tender, lang) : r.reply;
			}
			case "decision": {
				const r = resolve(s, intent.ref, intent, lang);
				if (!r.ok) return r.reply;
				if (!intent.reason)
					return askFor(
						"decision_reason",
						r.tender,
						text,
						source,
						lang,
						intent.decision,
					);
				return propose(
					{
						kind: "decision",
						tenderId: r.tender.id,
						decision: intent.decision,
						reason: intent.reason,
					},
					text,
					source,
					lang,
				);
			}
			case "start_agent": {
				const r = resolve(s, intent.ref, intent, lang);
				if (!r.ok) return r.reply;
				if (r.tender.bid?.agent_job)
					return reply(
						say(
							lang,
							`${tenderName(r.tender, "hi")} पर Bid Manager पहले से काम कर रहा है।`,
							`${tenderName(r.tender, "te")} పై Bid Manager ఇప్పటికే పని చేస్తోంది.`,
							`${tenderName(r.tender, "kn")} ಮೇಲೆ Bid Manager ಈಗಾಗಲೇ ಕೆಲಸ ಮಾಡುತ್ತಿದೆ.`,
							`The Bid Manager is already working on ${tenderName(r.tender, "en")}.`,
						),
						{ tenders: [r.tender.id], suggest: ["pending", "status"] },
					);
				return propose(
					{ kind: "start_agent", tenderId: r.tender.id },
					text,
					source,
					lang,
				);
			}
			case "submit_request":
				return submitRefusal(lang);
			case "submitted": {
				const r = resolve(s, intent.ref, intent, lang, PREPARING);
				if (!r.ok) return r.reply;
				return propose(
					{ kind: "submitted", tenderId: r.tender.id },
					text,
					source,
					lang,
				);
			}
			case "won": {
				const r = resolve(s, intent.ref, intent, lang, AWAITING_RESULT);
				if (!r.ok) return r.reply;
				if (intent.amount === null)
					return askFor("won_value", r.tender, text, source, lang);
				return propose(
					{ kind: "won", tenderId: r.tender.id, value: intent.amount },
					text,
					source,
					lang,
				);
			}
			case "lost": {
				const r = resolve(s, intent.ref, intent, lang, AWAITING_RESULT);
				if (!r.ok) return r.reply;
				if (intent.rank === null)
					return askFor("lost_rank", r.tender, text, source, lang);
				return propose(
					{ kind: "lost", tenderId: r.tender.id, rank: intent.rank },
					text,
					source,
					lang,
				);
			}
			case "approvals":
				return approvalsList(s, lang);
			case "approve":
			case "reject": {
				const id = resolveRequest(s, intent.ref);
				if (id === null) {
					// "Reject" with no request waiting: about a tender, it means not for us.
					if (intent.type === "reject") {
						const r = resolve(s, intent.ref, intent, lang);
						if (r.ok) return askReason(r.tender, text, source, lang);
					}
					return reply(
						say(
							lang,
							"अभी कोई approval pending नहीं है।",
							"ప్రస్తుతం pending approvals లేవు.",
							"ಈಗ ಯಾವ approval ಕೂಡ pending ಇಲ್ಲ.",
							"Nothing is waiting for approval.",
						),
						{ suggest: ["status"] },
					);
				}
				if (id === "many") {
					const list = approvalsList(s, lang);
					return reply(
						`${say(lang, "किसको?", "దేనిని?", "ಯಾವುದನ್ನು?", "Which one?")} ${list.text}`,
						{ tenders: list.tenders, suggest: ["approve", "reject"] },
					);
				}
				ctx.request = id;
				return propose(
					{ kind: intent.type, requestId: id },
					text,
					source,
					lang,
				);
			}
			case "status_running":
				return runningBids(s, lang);
			case "status_deadlines":
				return deadlines(s, lang);
			case "closing_on":
				return closingOn(s, intent.day, lang);
			case "status_emd":
				return emdDue(s, lang);
			case "reset_demo":
				return propose({ kind: "reset" }, text, source, lang);
			case "yes":
			case "no":
			case "correct":
				return reply(
					say(
						lang,
						"अभी कुछ भी हाँ या ना का इंतज़ार नहीं कर रहा।",
						"ప్రస్తుతం ఏదీ మీ అవును కోసం వేచి లేదు.",
						"ಈಗ ಯಾವುದೂ ನಿಮ್ಮ ಉತ್ತರಕ್ಕಾಗಿ ಕಾಯುತ್ತಿಲ್ಲ.",
						"Nothing is waiting for a yes or no right now.",
					),
					{ suggest: ["briefing", "list"] },
				);
			default:
				return unclear(lang);
		}
	})();

	if (intent.type !== "unknown") ctx.unclear = 0;
	if (out.text && intent.type !== "repeat" && intent.type !== "slower")
		ctx.lastReply = out;
	return { intent, reply: out };
}

/** The sentence a sample button stands for, in the current language. */
export function sampleText(key: SampleKey, lang: Language): string {
	return SAMPLES[key][lang];
}
