// The conversation: what was understood → what to say and show. Keeps the dialogue context (the list just
// read, the page, the tender in focus, a pending "which one?") and reads the demo state.
// Batch 1 answers questions (briefing, list, more, why, details, filters, profile, help). Changes (keep,
// not for us, restore, profile, search now, undo) arrive with the read-back and spoken yes in the next batch.
import {
	applyFilter,
	DEFAULT_FILTER,
	type TenderFilter,
} from "@/domain/filters";
import { reasons, scoreAll } from "@/domain/scoring";
import type { Language, ScoredTender } from "@/domain/types";
import type { DetailField } from "@/language/lexicon";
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
	type Intent,
	type TenderRef,
	understand,
	vocabularyOf,
} from "@/language/understand";
import { type DemoState, getState, markSeen, setFilter } from "@/state/store";

export type Reply = {
	text: string;
	/** Tenders to show as cards under the reply. */
	tenders: string[];
	/** What to offer next as sample buttons. */
	suggest: SampleKey[];
	/** Speak this reply (false for silent acknowledgements like "stop"). */
	speak: boolean;
};

const PAGE = 3;
/** Below this, what was heard is too unsure to act on (F11). */
const MIN_CONFIDENCE = 0.4;

type Pending = { kind: "which"; intent: Intent; options: string[] } | null;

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
		suggest: left > 0 ? ["more", "why", "about"] : ["why", "about", "filter"],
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

function resolve(
	s: DemoState,
	ref: TenderRef | null,
	intent: Intent,
	lang: Language,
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
			(t) =>
				ref.ids.includes(t.id) &&
				(t.status === "new" || t.status === "seen" || t.status === "kept"),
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
			ctx.list = options.map((t) => t.id);
			ctx.page = 0;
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
		if (t) return { ok: true, tender: t };
	}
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

function comingNext(lang: Language, what: string): Reply {
	return reply(
		say(
			lang,
			`${what} आवाज़ से अगले step में आ रहा है: पढ़कर सुनाना और आपकी 'हाँ' के बाद ही save। अभी आप सुन और पूछ सकते हैं।`,
			`${what} తదుపరి దశలో వస్తుంది: చదివి వినిపించి, మీ 'అవును' తర్వాతే save. ఇప్పుడు వినవచ్చు, అడగవచ్చు.`,
			`${what} by voice comes in the next step: read back and saved only after your yes. For now you can listen and ask.`,
		),
		{ suggest: ["list", "why", "about"] },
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

// ── Entry point ────────────────────────────────────────────────────────────────────────────────

/** Understand one sentence and answer it. `confidence` comes from speech; taps and typing are 1. */
export function respond(
	text: string,
	confidence = 1,
): { intent: Intent; reply: Reply } {
	const s = getState();
	const lang = s.language;
	const vocab = vocabularyOf(s.tenders.filter((t) => !t.held_back));
	let { intent } = understand(text, vocab);

	if (confidence < MIN_CONFIDENCE) {
		const r = unclear(lang);
		return { intent: { type: "unknown" }, reply: r };
	}

	// Answering "which one?": an ordinal or buyer picks among the options, then the question continues.
	if (ctx.pending?.kind === "which") {
		const pending = ctx.pending;
		const ref =
			intent.type === "detail" ||
			intent.type === "why" ||
			intent.type === "keep" ||
			intent.type === "not_for_us"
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
			case "keep":
				return comingNext(
					lang,
					say(lang, "Tender रखना", "టెండర్ ఉంచడం", "Keeping a tender"),
				);
			case "not_for_us":
				return comingNext(
					lang,
					say(lang, "'हमारे लिए नहीं'", "'మనకు వద్దు'", "Setting a tender aside"),
				);
			case "restore":
				return comingNext(
					lang,
					say(lang, "वापस लाना", "తిరిగి తీసుకురావడం", "Restoring a tender"),
				);
			case "profile_set":
				return comingNext(
					lang,
					say(lang, "Profile बदलना", "profile మార్చడం", "Changing the profile"),
				);
			case "search_now":
				return comingNext(
					lang,
					say(lang, "नई search", "కొత్త search", "A new search"),
				);
			case "undo":
				return comingNext(lang, say(lang, "Undo", "Undo", "Undo"));
			case "reset_demo":
				return comingNext(
					lang,
					say(
						lang,
						"Demo reset (ऊपर का बटन अभी काम करता है)",
						"Demo reset (పైన ఉన్న బటన్ పనిచేస్తుంది)",
						"Resetting the demo (the button at the top works now)",
					),
				);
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
