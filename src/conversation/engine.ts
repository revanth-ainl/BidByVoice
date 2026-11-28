// The conversation: what was understood → what to say and show. Keeps the dialogue context (the list just
// read, the page, the tender in focus, a pending "which one?") and reads the demo state.
// Questions are answered at once. Changes (keep, not for us, restore, profile, undo, reset) are read back
// and applied only after a spoken yes (F6); "nahi, …" corrects what is waiting (F9).
import {
	applyFilter,
	DEFAULT_FILTER,
	type TenderFilter,
} from "@/domain/filters";
import { reasons, scoreAll } from "@/domain/scoring";
import type {
	ActivitySource,
	Language,
	ScoredTender,
	TenderStatus,
} from "@/domain/types";
import type { DetailField } from "@/language/lexicon";
import { normalize } from "@/language/normalize";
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
	| null;

type Context = {
	list: string[];
	page: number;
	focus: string | null;
	pending: Pending;
	lastReply: Reply | null;
	unclear: number;
};

const ctx: Context = {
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
	};
}

/** Pick the phrase for the current language. */
function say(lang: Language, hi: string, te: string, en: string) {
	return lang === "hi" ? hi : lang === "te" ? te : en;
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
					`${left} more. Say 'next'.`,
				)
			: "";
	return reply([intro, ...lines, tail].filter(Boolean).join(" "), {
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

const LIVE: TenderStatus[] = ["new", "seen", "kept"];

function resolve(
	s: DemoState,
	ref: TenderRef | null,
	intent: Intent,
	lang: Language,
	statuses: TenderStatus[] = LIVE,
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
		const active = all.filter(
			(t) => ref.ids.includes(t.id) && statuses.includes(t.status),
		);
		// Prefer the ones in the list just read; then the relevant ones.
		const listed = active.filter((t) => inList.includes(t.id));
		const pool = listed.length
			? listed
			: active.filter((t) => t.band !== "low");
		const options = pool.length ? pool : active;
		if (options.length === 1) return { ok: true, tender: options[0] };
		if (options.length > 1) {
			ctx.pending = {
				kind: "which",
				intent,
				options: options.map((t) => t.id),
			};
			const lines = options.map((t, i) => listItem(t, i + 1, lang));
			return {
				ok: false,
				reply: reply(
					[
						say(
							lang,
							`${ref.name.toUpperCase()} के ${options.length} tender हैं। कौन सा?`,
							`${ref.name.toUpperCase()}వి ${options.length} టెండర్లు ఉన్నాయి. ఏది?`,
							`There are ${options.length} ${ref.name.toUpperCase()} tenders. Which one?`,
						),
						...lines,
					].join(" "),
					{ tenders: options.map((t) => t.id), suggest: [] },
				),
			};
		}
	}
	if (ref?.kind === "this" || ref === null) {
		const t = find(ctx.focus ?? undefined);
		if (t && statuses.includes(t.status)) return { ok: true, tender: t };
	}
	// Missing: one short question, never a guess (F12). "pehla / doosra" next picks from the list.
	if (inList.length) ctx.pending = { kind: "which", intent, options: inList };
	return {
		ok: false,
		reply: reply(
			say(
				lang,
				"कौन सा tender? 'पहला', 'दूसरा' या buyer का नाम बोलिए।",
				"ఏ టెండర్? 'మొదటిది', 'రెండోది' లేదా buyer పేరు చెప్పండి.",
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
	const kept = all.filter((t) => t.status === "kept").length;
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
					kept ? `आपने ${kept} tender रखे हैं।` : "",
					"सुनने के लिए कहिए 'नए tender बताओ'।",
				]
			: lang === "te"
				? [
						`ఈ రోజు ${newMatched.length} కొత్త matched టెండర్లు ఉన్నాయి.`,
						soonest
							? `త్వరగా ముగిసేది: ${tenderName(soonest, "te")}, ${daysLeft(soonest.days_to_close, "te")}, ${soonest.score}% match.`
							: "",
						corrigenda ? `${corrigenda} టెండర్‌లో corrigendum వచ్చింది.` : "",
						kept ? `మీరు ${kept} టెండర్లు ఉంచారు.` : "",
						"వినడానికి 'కొత్త టెండర్లు చెప్పు' అనండి.",
					]
				: [
						`You have ${newMatched.length} new matched tenders today.`,
						soonest
							? `Closing soonest: ${tenderName(soonest, "en")}, ${daysLeft(soonest.days_to_close, "en")}, ${soonest.score}% match.`
							: "",
						urgent > 1 ? `${urgent} close within three days.` : "",
						corrigenda ? `${corrigenda} has a corrigendum.` : "",
						kept ? `You have kept ${kept}.` : "",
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
		`${tenderName(t, "en")}: ${t.score}% match.`,
	);
	const plus = good.length
		? say(
				lang,
				`सही: ${joinList(good, "hi")}।`,
				`సరిపోయేవి: ${joinList(good, "te")}.`,
				`Matches: ${joinList(good, "en")}.`,
			)
		: "";
	const minus = bad.length
		? say(
				lang,
				`कमी: ${joinList(bad, "hi")}।`,
				`లోపాలు: ${joinList(bad, "te")}.`,
				`Not matching: ${joinList(bad, "en")}.`,
			)
		: say(lang, "कोई कमी नहीं।", "లోపాలు లేవు.", "Nothing against it.");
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
					`The EMD for ${name} is ${amount(t.emd, "en")}.`,
				);
			case "value":
				return say(
					lang,
					`${name} की value ${amount(t.value, "hi")} है।`,
					`${name} విలువ ${amount(t.value, "te")}.`,
					`${name} is worth ${amount(t.value, "en")}.`,
				);
			case "closing":
				return say(
					lang,
					`${name} की last date: ${date}।`,
					`${name} చివరి తేదీ: ${date}.`,
					`Last date for ${name}: ${date}.`,
				);
			case "buyer":
				return say(
					lang,
					`Buyer है ${t.authority}।`,
					`కొనుగోలుదారు ${t.authority}.`,
					`The buyer is ${t.authority}.`,
				);
			case "portal":
				return say(
					lang,
					`यह ${t.portal} portal पर है।`,
					`ఇది ${t.portal} portalలో ఉంది.`,
					`It is on the ${t.portal} portal.`,
				);
			case "id":
				return say(
					lang,
					`Tender number ${t.portal_tender_id} है।`,
					`టెండర్ నంబర్ ${t.portal_tender_id}.`,
					`The tender number is ${t.portal_tender_id}.`,
				);
			default:
				return say(
					lang,
					`${t.title}। Buyer: ${t.authority}। Value ${amount(t.value, "hi")}, EMD ${amount(t.emd, "hi")}। Last date ${date}। ${t.portal} portal, ${t.score}% match।`,
					`${t.title}. కొనుగోలుదారు: ${t.authority}. విలువ ${amount(t.value, "te")}, EMD ${amount(t.emd, "te")}. చివరి తేదీ ${date}. ${t.portal} portal, ${t.score}% match.`,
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
			"I didn't catch that. Could you say it again?",
		),
		{ suggest: [] },
	);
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
		const statuses: TenderStatus[] =
			c.kind === "restore" ? ["not_for_us"] : LIVE;
		const r = resolve(s, intent.ref, { type: "unknown" }, lang, statuses);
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

	// Answering "which one?": an ordinal or buyer picks among the options, then the question continues.
	if (ctx.pending?.kind === "which") {
		const pending = ctx.pending;
		const ref =
			intent.type === "detail" ||
			intent.type === "why" ||
			intent.type === "keep" ||
			intent.type === "not_for_us" ||
			intent.type === "restore"
				? intent.ref
				: null;
		if (ref && ref.kind === "ordinal" && pending.options[ref.n - 1]) {
			ctx.focus = pending.options[ref.n - 1];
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
						`${n} matched tenders, best first.`,
					),
				);
			case "more":
				if (!ctx.list.length)
					return startList(s, lang, (n) =>
						say(lang, `${n} tender हैं।`, `${n} టెండర్లు.`, `${n} tenders.`),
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
								`The last search ran on ${day(s.last_search_at, "en")}.`,
							)
						: say(
								lang,
								"अभी तक कोई search नहीं हुई।",
								"ఇంకా search జరగలేదు.",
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
				const r = resolve(s, intent.ref, intent, lang, ["not_for_us"]);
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
							"There is nothing to undo.",
						),
					);
				return propose(change, text, source, lang);
			}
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
