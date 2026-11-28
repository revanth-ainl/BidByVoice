// Changes made by voice (F6): each is read back first and applied only after a spoken yes, then logged
// (F10) with what was heard. Keep, not for us, restore (C2), profile (C10), undo (F9), demo reset (44).
import { scoreAll } from "@/domain/scoring";
import {
	type ActivitySource,
	type Language,
	NFU_REASONS,
	type NfuReasonCode,
	type Profile,
	type ScoredTender,
} from "@/domain/types";
import { amount, joinList, tenderName } from "@/language/say";
import type { Reason } from "@/language/understand";
import {
	changeProfile,
	changeTender,
	getState,
	lastUndoable,
	resetDemo,
	undoLast,
} from "@/state/store";

export type Change =
	| { kind: "keep"; tenderId: string }
	| { kind: "not_for_us"; tenderId: string; reason: Reason }
	| { kind: "restore"; tenderId: string }
	| { kind: "profile"; change: Partial<Profile> }
	| { kind: "undo"; action: string }
	| { kind: "reset" };

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const say = (lang: Language, hi: string, te: string, en: string) =>
	lang === "hi" ? hi : lang === "te" ? te : en;

export const REASON_WORDS: Record<NfuReasonCode, Record<Language, string>> = {
	not_our_category: {
		hi: "हमारा काम नहीं",
		te: "మా పని కాదు",
		en: "not our category",
	},
	value_too_low: { hi: "value बहुत कम", te: "విలువ తక్కువ", en: "value too low" },
	value_too_high: {
		hi: "value बहुत ज़्यादा",
		te: "విలువ ఎక్కువ",
		en: "value too high",
	},
	outside_regions: {
		hi: "हमारे इलाके से बाहर",
		te: "మా ప్రాంతం బయట",
		en: "outside our regions",
	},
	too_little_time: { hi: "समय कम है", te: "సమయం తక్కువ", en: "too little time" },
	brand_specific: {
		hi: "brand-specific है",
		te: "brand-specific",
		en: "brand-specific",
	},
	eligibility: {
		hi: "eligibility पूरी नहीं होती",
		te: "అర్హత లేదు",
		en: "eligibility we cannot meet",
	},
	other: { hi: "दूसरी वजह", te: "ఇతర కారణం", en: "other" },
};

export function reasonWords(r: Reason, lang: Language): string {
	if (r.code === "other" && r.comment) return `"${r.comment}"`;
	return REASON_WORDS[r.code][lang];
}

function tender(id: string): ScoredTender | null {
	const s = getState();
	return scoreAll(s.tenders, s.profile).find((t) => t.id === id) ?? null;
}

/** The profile change in words: only the parts that change. */
export function profileWords(c: Partial<Profile>, lang: Language): string {
	const parts: string[] = [];
	if (c.keywords_include?.length)
		parts.push(
			say(
				lang,
				`काम: ${joinList(c.keywords_include, "hi")}`,
				`పని: ${joinList(c.keywords_include, "te")}`,
				`you do ${joinList(c.keywords_include, "en")}`,
			),
		);
	if (c.keywords_exclude?.length)
		parts.push(
			say(
				lang,
				`नहीं करते: ${joinList(c.keywords_exclude, "hi")}`,
				`చేయనివి: ${joinList(c.keywords_exclude, "te")}`,
				`you don't do ${joinList(c.keywords_exclude, "en")}`,
			),
		);
	if (c.states?.length)
		parts.push(
			say(
				lang,
				`States: ${joinList(c.states, "hi")}`,
				`రాష్ట్రాలు: ${joinList(c.states, "te")}`,
				`states ${joinList(c.states, "en")}`,
			),
		);
	if (c.value_min !== undefined && c.value_min !== null)
		parts.push(
			say(
				lang,
				`कम से कम value ${amount(c.value_min, "hi")}`,
				`కనీస విలువ ${amount(c.value_min, "te")}`,
				`value from ${amount(c.value_min, "en")}`,
			),
		);
	if (c.value_max !== undefined && c.value_max !== null)
		parts.push(
			say(
				lang,
				`ज़्यादा से ज़्यादा value ${amount(c.value_max, "hi")}`,
				`గరిష్ట విలువ ${amount(c.value_max, "te")}`,
				`value up to ${amount(c.value_max, "en")}`,
			),
		);
	if (c.emd_max !== undefined && c.emd_max !== null)
		parts.push(
			say(
				lang,
				`EMD ${amount(c.emd_max, "hi")} तक`,
				`EMD ${amount(c.emd_max, "te")} వరకు`,
				`EMD up to ${amount(c.emd_max, "en")}`,
			),
		);
	if (c.min_days_to_close !== undefined)
		parts.push(
			say(
				lang,
				`कम से कम ${c.min_days_to_close} दिन बाकी`,
				`కనీసం ${c.min_days_to_close} రోజులు మిగిలి ఉండాలి`,
				`at least ${c.min_days_to_close} days left`,
			),
		);
	return parts.join(say(lang, "; ", "; ", "; "));
}

/**
 * Merge a spoken profile change into the profile: "we don't do" adds to that list, "we do" replaces the
 * list of what we do. Only parts that really change are kept, so the read-back says only those.
 */
export function mergeProfile(
	p: Profile,
	c: Partial<Profile>,
): Partial<Profile> {
	const out: Partial<Profile> = { ...c };
	const same = (a: string[], b: string[]) =>
		a.length === b.length && a.every((x) => b.includes(x));
	let include = c.keywords_include ?? p.keywords_include;
	let exclude = p.keywords_exclude;
	if (c.keywords_exclude) {
		exclude = [...new Set([...p.keywords_exclude, ...c.keywords_exclude])];
		include = include.filter((k) => !exclude.includes(k));
	}
	if (c.keywords_include)
		exclude = exclude.filter((k) => !c.keywords_include?.includes(k));
	if (same(include, p.keywords_include)) delete out.keywords_include;
	else out.keywords_include = include;
	if (same(exclude, p.keywords_exclude)) delete out.keywords_exclude;
	else out.keywords_exclude = exclude;
	return out;
}

/** What it reads back before a change, ending with the yes / no question. */
export function readBack(change: Change, lang: Language): string {
	const ask = say(lang, "हाँ या नहीं?", "అవునా కాదా?", "Yes or no?");
	switch (change.kind) {
		case "keep": {
			const t = tender(change.tenderId);
			if (!t) return "";
			return say(
				lang,
				`${tenderName(t, "hi")}, "${t.title}", को Our tenders में रखूँ? ${ask}`,
				`${tenderName(t, "te")}, "${t.title}", ను Our tendersలో ఉంచాలా? ${ask}`,
				`Keep ${tenderName(t, "en")}, "${t.title}", in Our tenders? ${ask}`,
			);
		}
		case "not_for_us": {
			const t = tender(change.tenderId);
			if (!t) return "";
			const why = reasonWords(change.reason, lang);
			return say(
				lang,
				`${tenderName(t, "hi")} को "हमारे लिए नहीं" में डालूँ, वजह: ${why}? ${ask}`,
				`${tenderName(t, "te")} ను "మనకు వద్దు"లో పెట్టాలా, కారణం: ${why}? ${ask}`,
				`Set aside ${tenderName(t, "en")} as not for us, because: ${why}? ${ask}`,
			);
		}
		case "restore": {
			const t = tender(change.tenderId);
			if (!t) return "";
			return say(
				lang,
				`${tenderName(t, "hi")} को वापस list में लाऊँ? ${ask}`,
				`${tenderName(t, "te")} ను తిరిగి జాబితాలోకి తేవాలా? ${ask}`,
				`Bring ${tenderName(t, "en")} back to the list? ${ask}`,
			);
		}
		case "profile":
			return say(
				lang,
				`Profile बदलूँ: ${profileWords(change.change, "hi")}? ${ask}`,
				`Profile మార్చాలా: ${profileWords(change.change, "te")}? ${ask}`,
				`Change the profile: ${profileWords(change.change, "en")}? ${ask}`,
			);
		case "undo":
			return say(
				lang,
				`आखिरी बदलाव वापस करूँ: "${change.action}"? ${ask}`,
				`చివరి మార్పు వెనక్కి తీసుకోవాలా: "${change.action}"? ${ask}`,
				`Undo the last change: "${change.action}"? ${ask}`,
			);
		case "reset":
			return say(
				lang,
				`Demo शुरू से करूँ? सारे बदलाव हट जाएँगे। ${ask}`,
				`Demo మొదటి నుండి మొదలుపెట్టాలా? అన్ని మార్పులు పోతాయి. ${ask}`,
				`Start the demo again? All changes will be cleared. ${ask}`,
			);
	}
}

function action(change: Change): string {
	const t = "tenderId" in change ? tender(change.tenderId) : null;
	const name = t ? `${t.title} (${t.buyer_short})` : "";
	switch (change.kind) {
		case "keep":
			return `Kept in Our tenders: ${name}`;
		case "not_for_us":
			return `Set aside as not for us: ${name}. Reason: ${NFU_REASONS[change.reason.code]}${change.reason.comment ? ` ("${change.reason.comment}")` : ""}`;
		case "restore":
			return `Brought back to the list: ${name}`;
		case "profile":
			return `Profile changed: ${profileWords(change.change, "en")}`;
		case "undo":
			return `Undid: ${change.action}`;
		case "reset":
			return "Demo reset";
	}
}

/** Apply a confirmed change, log it, and say what was done. */
export function apply(
	change: Change,
	heard: string,
	source: ActivitySource,
	lang: Language,
): string {
	const log = { heard, source, action: action(change) };
	const now = new Date().toISOString();
	switch (change.kind) {
		case "keep": {
			changeTender(change.tenderId, { status: "kept", kept_at: now }, log);
			const t = tender(change.tenderId);
			return say(
				lang,
				`रख लिया। ${t ? tenderName(t, "hi") : "Tender"} अब Our tenders में है।`,
				`ఉంచాను. ${t ? tenderName(t, "te") : "టెండర్"} ఇప్పుడు Our tendersలో ఉంది.`,
				`Kept. ${t ? cap(tenderName(t, "en")) : "The tender"} is now in Our tenders.`,
			);
		}
		case "not_for_us":
			changeTender(
				change.tenderId,
				{
					status: "not_for_us",
					nfu_reason_code: change.reason.code,
					nfu_comment: change.reason.comment,
				},
				log,
			);
			return say(
				lang,
				`हटा दिया, वजह लिख ली: ${reasonWords(change.reason, "hi")}। 'वापस लाओ' कहकर ला सकते हैं।`,
				`పక్కన పెట్టాను, కారణం: ${reasonWords(change.reason, "te")}. 'తిరిగి తీసుకురా' అని తేవచ్చు.`,
				`Set aside, reason noted: ${reasonWords(change.reason, "en")}. Say 'bring it back' to restore it.`,
			);
		case "restore":
			changeTender(
				change.tenderId,
				{ status: "seen", nfu_reason_code: null, nfu_comment: null },
				log,
			);
			return say(lang, "वापस ले आया।", "తిరిగి తెచ్చాను.", "Brought back.");
		case "profile": {
			changeProfile(change.change, log);
			const s = getState();
			const matched = scoreAll(s.tenders, s.profile).filter(
				(t) =>
					t.band === "matched" &&
					(t.status === "new" || t.status === "seen") &&
					t.days_to_close >= 0,
			).length;
			return say(
				lang,
				`Profile save हो गई। अब ${matched} matched tender हैं।`,
				`Profile సేవ్ అయింది. ఇప్పుడు ${matched} matched టెండర్లు ఉన్నాయి.`,
				`Profile saved. There are now ${matched} matched tenders.`,
			);
		}
		case "undo": {
			const undone = undoLast(heard, source);
			return undone
				? say(lang, "वापस कर दिया।", "వెనక్కి తీసుకున్నాను.", "Undone.")
				: say(
						lang,
						"वापस करने को कुछ नहीं है।",
						"వెనక్కి తీసుకోవడానికి ఏమీ లేదు.",
						"There is nothing to undo.",
					);
		}
		case "reset":
			resetDemo();
			return say(
				lang,
				"Demo शुरू से। सारे sample tender वापस आ गए।",
				"Demo మొదటి నుండి. అన్ని sample టెండర్లు తిరిగి వచ్చాయి.",
				"The demo starts again. All sample tenders are back.",
			);
	}
}

/** The undo read-back needs the last change's action; null when there is nothing to undo. */
export function undoChange(): Change | null {
	const last = lastUndoable(getState());
	return last ? { kind: "undo", action: last.action } : null;
}

export function cancelled(lang: Language): string {
	return say(
		lang,
		"ठीक है, कुछ नहीं बदला।",
		"సరే, ఏమీ మార్చలేదు.",
		"Okay, nothing was changed.",
	);
}

/** The reasons to offer as buttons when asking "why not for us?". */
export function reasonChoices(lang: Language): string[] {
	const codes: NfuReasonCode[] = [
		"not_our_category",
		"value_too_low",
		"value_too_high",
		"outside_regions",
		"too_little_time",
		"brand_specific",
		"eligibility",
	];
	return codes.map((c) => REASON_WORDS[c][lang]);
}
