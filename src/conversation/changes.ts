// Changes made by voice (F6): each is read back first and applied only after a spoken yes, then logged
// (F10) with what was heard. Keep, not for us, restore (C2), profile (C10), undo (F9), demo reset (44).
import { scoreAll } from "@/domain/scoring";
import {
	type ActivitySource,
	type Bid,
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
	changeRequest,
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
	| { kind: "reset" }
	| {
			kind: "decision";
			tenderId: string;
			decision: "go" | "no_go";
			reason: string;
	  }
	| { kind: "submitted"; tenderId: string }
	| { kind: "won"; tenderId: string; value: number }
	| { kind: "lost"; tenderId: string; rank: number }
	| { kind: "start_agent"; tenderId: string }
	| { kind: "approve"; requestId: string }
	| { kind: "reject"; requestId: string };

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const say = (lang: Language, hi: string, te: string, kn: string, en: string) =>
	lang === "hi" ? hi : lang === "te" ? te : lang === "kn" ? kn : en;

export const REASON_WORDS: Record<NfuReasonCode, Record<Language, string>> = {
	not_our_category: {
		hi: "हमारा काम नहीं",
		te: "మా పని కాదు",
		kn: "ನಮ್ಮ ಕೆಲಸ ಅಲ್ಲ",
		en: "not our category",
	},
	value_too_low: {
		hi: "value बहुत कम",
		te: "విలువ తక్కువ",
		kn: "ಮೌಲ್ಯ ತುಂಬಾ ಕಡಿಮೆ",
		en: "value too low",
	},
	value_too_high: {
		hi: "value बहुत ज़्यादा",
		te: "విలువ ఎక్కువ",
		kn: "ಮೌಲ್ಯ ತುಂಬಾ ಹೆಚ್ಚು",
		en: "value too high",
	},
	outside_regions: {
		hi: "हमारे इलाके से बाहर",
		te: "మా ప్రాంతం బయట",
		kn: "ನಮ್ಮ ಪ್ರದೇಶದ ಹೊರಗೆ",
		en: "outside our regions",
	},
	too_little_time: {
		hi: "समय कम है",
		te: "సమయం తక్కువ",
		kn: "ಸಮಯ ಕಡಿಮೆ",
		en: "too little time",
	},
	brand_specific: {
		hi: "brand-specific है",
		te: "brand-specific",
		kn: "brand-specific",
		en: "brand-specific",
	},
	eligibility: {
		hi: "eligibility पूरी नहीं होती",
		te: "అర్హత లేదు",
		kn: "ಅರ್ಹತೆ ಇಲ್ಲ",
		en: "eligibility we cannot meet",
	},
	other: { hi: "दूसरी वजह", te: "ఇతర కారణం", kn: "ಬೇರೆ ಕಾರಣ", en: "other" },
};

export function reasonWords(r: Reason, lang: Language): string {
	if (r.code === "other" && r.comment) return `"${r.comment}"`;
	return REASON_WORDS[r.code][lang];
}

function tender(id: string): ScoredTender | null {
	const s = getState();
	return scoreAll(s.tenders, s.profile).find((t) => t.id === id) ?? null;
}

/** A bid record for a tender we start bidding on by a decision or a recorded submission. */
function newBid(id: string): Bid {
	return {
		bid_id: `BBV-${id.slice(1).padStart(4, "0")}`,
		bid_status: "draft",
		decision: null,
		decision_reason: null,
		decided_at: null,
		submitted_at: null,
		result: "awaiting",
		awarded_value: null,
		our_rank: null,
		emd_paid: false,
		emd_returned: false,
		agent_job: null,
	};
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
				`ಕೆಲಸ: ${joinList(c.keywords_include, "kn")}`,
				`you do ${joinList(c.keywords_include, "en")}`,
			),
		);
	if (c.keywords_exclude?.length)
		parts.push(
			say(
				lang,
				`नहीं करते: ${joinList(c.keywords_exclude, "hi")}`,
				`చేయనివి: ${joinList(c.keywords_exclude, "te")}`,
				`ಮಾಡದಿರುವುದು: ${joinList(c.keywords_exclude, "kn")}`,
				`you don't do ${joinList(c.keywords_exclude, "en")}`,
			),
		);
	if (c.states?.length)
		parts.push(
			say(
				lang,
				`States: ${joinList(c.states, "hi")}`,
				`రాష్ట్రాలు: ${joinList(c.states, "te")}`,
				`ರಾಜ್ಯಗಳು: ${joinList(c.states, "kn")}`,
				`states ${joinList(c.states, "en")}`,
			),
		);
	if (c.value_min !== undefined && c.value_min !== null)
		parts.push(
			say(
				lang,
				`कम से कम value ${amount(c.value_min, "hi")}`,
				`కనీస విలువ ${amount(c.value_min, "te")}`,
				`ಕನಿಷ್ಠ ಮೌಲ್ಯ ${amount(c.value_min, "kn")}`,
				`value from ${amount(c.value_min, "en")}`,
			),
		);
	if (c.value_max !== undefined && c.value_max !== null)
		parts.push(
			say(
				lang,
				`ज़्यादा से ज़्यादा value ${amount(c.value_max, "hi")}`,
				`గరిష్ట విలువ ${amount(c.value_max, "te")}`,
				`ಗರಿಷ್ಠ ಮೌಲ್ಯ ${amount(c.value_max, "kn")}`,
				`value up to ${amount(c.value_max, "en")}`,
			),
		);
	if (c.emd_max !== undefined && c.emd_max !== null)
		parts.push(
			say(
				lang,
				`EMD ${amount(c.emd_max, "hi")} तक`,
				`EMD ${amount(c.emd_max, "te")} వరకు`,
				`EMD ${amount(c.emd_max, "kn")}ವರೆಗೆ`,
				`EMD up to ${amount(c.emd_max, "en")}`,
			),
		);
	if (c.min_days_to_close !== undefined)
		parts.push(
			say(
				lang,
				`कम से कम ${c.min_days_to_close} दिन बाकी`,
				`కనీసం ${c.min_days_to_close} రోజులు మిగిలి ఉండాలి`,
				`ಕನಿಷ್ಠ ${c.min_days_to_close} ದಿನ ಉಳಿದಿರಬೇಕು`,
				`at least ${c.min_days_to_close} days left`,
			),
		);
	return parts.join(say(lang, "; ", "; ", "; ", "; "));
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
	const ask = say(lang, "हाँ या नहीं?", "అవునా కాదా?", "ಹೌದು ಅಥವಾ ಬೇಡ?", "Yes or no?");
	switch (change.kind) {
		case "keep": {
			const t = tender(change.tenderId);
			if (!t) return "";
			return say(
				lang,
				`${tenderName(t, "hi")}, "${t.title}", को Our tenders में रखूँ? ${ask}`,
				`${tenderName(t, "te")}, "${t.title}", ను Our tendersలో ఉంచాలా? ${ask}`,
				`${tenderName(t, "kn")}, "${t.title}", ಅನ್ನು Our tendersನಲ್ಲಿ ಇಡಲೇ? ${ask}`,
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
				`${tenderName(t, "kn")} ಅನ್ನು "ನಮಗೆ ಬೇಡ"ದಲ್ಲಿ ಇಡಲೇ, ಕಾರಣ: ${why}? ${ask}`,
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
				`${tenderName(t, "kn")} ಅನ್ನು ಮತ್ತೆ ಪಟ್ಟಿಗೆ ತರಲೇ? ${ask}`,
				`Bring ${tenderName(t, "en")} back to the list? ${ask}`,
			);
		}
		case "profile":
			return say(
				lang,
				`Profile बदलूँ: ${profileWords(change.change, "hi")}? ${ask}`,
				`Profile మార్చాలా: ${profileWords(change.change, "te")}? ${ask}`,
				`Profile ಬದಲಾಯಿಸಲೇ: ${profileWords(change.change, "kn")}? ${ask}`,
				`Change the profile: ${profileWords(change.change, "en")}? ${ask}`,
			);
		case "undo":
			return say(
				lang,
				`आखिरी बदलाव वापस करूँ: "${change.action}"? ${ask}`,
				`చివరి మార్పు వెనక్కి తీసుకోవాలా: "${change.action}"? ${ask}`,
				`ಕೊನೆಯ ಬದಲಾವಣೆಯನ್ನು ರದ್ದು ಮಾಡಲೇ: "${change.action}"? ${ask}`,
				`Undo the last change: "${change.action}"? ${ask}`,
			);
		case "decision": {
			const t = tender(change.tenderId);
			if (!t) return "";
			const word = change.decision === "go" ? "Go" : "No-Go";
			return say(
				lang,
				`${tenderName(t, "hi")} पर ${word}, वजह: "${change.reason}"। Save करूँ? ${ask}`,
				`${tenderName(t, "te")} పై ${word}, కారణం: "${change.reason}". Save చేయాలా? ${ask}`,
				`${tenderName(t, "kn")} ಮೇಲೆ ${word}, ಕಾರಣ: "${change.reason}". Save ಮಾಡಲೇ? ${ask}`,
				`${word} on ${tenderName(t, "en")}, because "${change.reason}". Save it? ${ask}`,
			);
		}
		case "submitted": {
			const t = tender(change.tenderId);
			if (!t) return "";
			return say(
				lang,
				`लिख लूँ कि ${tenderName(t, "hi")} आपने portal पर submit कर दिया है? ${ask}`,
				`${tenderName(t, "te")} ను మీరు portalలో submit చేశారని రాయాలా? ${ask}`,
				`${tenderName(t, "kn")} ಅನ್ನು ನೀವು portalನಲ್ಲಿ submit ಮಾಡಿದ್ದೀರಿ ಎಂದು ಬರೆದುಕೊಳ್ಳಲೇ? ${ask}`,
				`Record that you have submitted ${tenderName(t, "en")} on the portal? ${ask}`,
			);
		}
		case "won": {
			const t = tender(change.tenderId);
			if (!t) return "";
			return say(
				lang,
				`लिख लूँ कि ${tenderName(t, "hi")} मिल गया, ${amount(change.value, "hi")} पर? ${ask}`,
				`${tenderName(t, "te")} ${amount(change.value, "te")}కి వచ్చిందని రాయాలా? ${ask}`,
				`${tenderName(t, "kn")} ${amount(change.value, "kn")}ಗೆ ಸಿಕ್ಕಿತು ಎಂದು ಬರೆದುಕೊಳ್ಳಲೇ? ${ask}`,
				`Record that you won ${tenderName(t, "en")} at ${amount(change.value, "en")}? ${ask}`,
			);
		}
		case "lost": {
			const t = tender(change.tenderId);
			if (!t) return "";
			return say(
				lang,
				`लिख लूँ कि ${tenderName(t, "hi")} नहीं मिला, हम ${change.rank} नंबर पर रहे? ${ask}`,
				`${tenderName(t, "te")} రాలేదు, మనం ${change.rank}వ స్థానంలో ఉన్నామని రాయాలా? ${ask}`,
				`${tenderName(t, "kn")} ಸಿಗಲಿಲ್ಲ, ನಾವು ${change.rank}ನೇ ಸ್ಥಾನದಲ್ಲಿದ್ದೆವು ಎಂದು ಬರೆದುಕೊಳ್ಳಲೇ? ${ask}`,
				`Record that you lost ${tenderName(t, "en")}, placed ${change.rank}? ${ask}`,
			);
		}
		case "start_agent": {
			const t = tender(change.tenderId);
			if (!t) return "";
			return say(
				lang,
				`${tenderName(t, "hi")} पर Bid Manager agent शुरू करूँ? वो documents पढ़कर bid तैयार करेगा, और कुछ भी भेजने या submit करने से पहले आपसे पूछेगा। ${ask}`,
				`${tenderName(t, "te")} పై Bid Manager agent ప్రారంభించాలా? అది documents చదివి bid తయారు చేస్తుంది, ఏదైనా పంపే ముందు మిమ్మల్ని అడుగుతుంది. ${ask}`,
				`${tenderName(t, "kn")} ಮೇಲೆ Bid Manager agent ಶುರು ಮಾಡಲೇ? ಅದು documents ಓದಿ bid ಸಿದ್ಧಪಡಿಸುತ್ತದೆ, ಏನನ್ನಾದರೂ ಕಳುಹಿಸುವ ಅಥವಾ submit ಮಾಡುವ ಮೊದಲು ನಿಮ್ಮನ್ನು ಕೇಳುತ್ತದೆ. ${ask}`,
				`Start the Bid Manager agent on ${tenderName(t, "en")}? It reads the documents and prepares the bid, and asks you before sending or submitting anything. ${ask}`,
			);
		}
		case "approve":
		case "reject": {
			const r = getState().requests.find((x) => x.id === change.requestId);
			if (!r) return "";
			const yes = change.kind === "approve";
			return say(
				lang,
				`${yes ? "मंज़ूर करूँ" : "मना करूँ"}: "${r.ask.hi}" ${ask}`,
				`${yes ? "ఆమోదించాలా" : "తిరస్కరించాలా"}: "${r.ask.te}" ${ask}`,
				`${yes ? "ಅನುಮೋದಿಸಲೇ" : "ತಿರಸ್ಕರಿಸಲೇ"}: "${r.ask.kn}" ${ask}`,
				`${yes ? "Approve" : "Reject"}: "${r.ask.en}" ${ask}`,
			);
		}
		case "reset":
			return say(
				lang,
				`Demo शुरू से करूँ? सारे बदलाव हट जाएँगे। ${ask}`,
				`Demo మొదటి నుండి మొదలుపెట్టాలా? అన్ని మార్పులు పోతాయి. ${ask}`,
				`Demo ಮೊದಲಿನಿಂದ ಶುರು ಮಾಡಲೇ? ಎಲ್ಲಾ ಬದಲಾವಣೆಗಳು ಹೋಗುತ್ತವೆ. ${ask}`,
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
		case "decision":
			return `${change.decision === "go" ? "Go" : "No-Go"}: ${name}. Reason: "${change.reason}"`;
		case "submitted":
			return `Recorded as submitted: ${name}`;
		case "won":
			return `Recorded as won: ${name}, ${change.value.toLocaleString("en-IN")} rupees`;
		case "lost":
			return `Recorded as lost: ${name}, our rank ${change.rank}`;
		case "start_agent":
			return `Started the Bid Manager agent (sample job): ${name}`;
		case "approve":
		case "reject": {
			const r = getState().requests.find((x) => x.id === change.requestId);
			return `${change.kind === "approve" ? "Approved" : "Rejected"}: ${r?.ask.en ?? change.requestId}`;
		}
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
				`ಇಟ್ಟುಕೊಂಡೆ. ${t ? tenderName(t, "kn") : "ಟೆಂಡರ್"} ಈಗ Our tendersನಲ್ಲಿದೆ.`,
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
				`ಬದಿಗಿಟ್ಟೆ, ಕಾರಣ ಬರೆದುಕೊಂಡೆ: ${reasonWords(change.reason, "kn")}. 'ವಾಪಸ್ ತನ್ನಿ' ಎಂದು ಹೇಳಿ ಮತ್ತೆ ತರಬಹುದು.`,
				`Set aside, reason noted: ${reasonWords(change.reason, "en")}. Say 'bring it back' to restore it.`,
			);
		case "restore":
			changeTender(
				change.tenderId,
				{ status: "seen", nfu_reason_code: null, nfu_comment: null },
				log,
			);
			return say(
				lang,
				"वापस ले आया।",
				"తిరిగి తెచ్చాను.",
				"ವಾಪಸ್ ತಂದೆ.",
				"Brought back.",
			);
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
				`Profile save ಆಯಿತು. ಈಗ ${matched} matched ಟೆಂಡರ್‌ಗಳಿವೆ.`,
				`Profile saved. There are now ${matched} matched tenders.`,
			);
		}
		case "undo": {
			const undone = undoLast(heard, source);
			return undone
				? say(lang, "वापस कर दिया।", "వెనక్కి తీసుకున్నాను.", "ರದ್ದು ಮಾಡಿದೆ.", "Undone.")
				: say(
						lang,
						"वापस करने को कुछ नहीं है।",
						"వెనక్కి తీసుకోవడానికి ఏమీ లేదు.",
						"ರದ್ದು ಮಾಡಲು ಏನೂ ಇಲ್ಲ.",
						"There is nothing to undo.",
					);
		}
		case "decision": {
			const t = tender(change.tenderId);
			const bid = { ...(t?.bid ?? newBid(change.tenderId)) };
			bid.decision = change.decision;
			bid.decision_reason = change.reason;
			bid.decided_at = now;
			bid.bid_status = change.decision;
			changeTender(
				change.tenderId,
				{ status: "kept", kept_at: t?.kept_at ?? now, bid },
				log,
			);
			return change.decision === "go"
				? say(
						lang,
						"Go save हो गया। Tender अब Our tenders में Go दिखेगा।",
						"Go సేవ్ అయింది. టెండర్ Our tendersలో Go గా కనిపిస్తుంది.",
						"Go save ಆಯಿತು. ಟೆಂಡರ್ ಈಗ Our tendersನಲ್ಲಿ Go ಎಂದು ಕಾಣುತ್ತದೆ.",
						"Go saved. The tender now shows as Go in Our tenders.",
					)
				: say(
						lang,
						"No-Go save हो गया, वजह के साथ।",
						"No-Go కారణంతో సేవ్ అయింది.",
						"No-Go ಕಾರಣದೊಂದಿಗೆ save ಆಯಿತು.",
						"No-Go saved, with the reason.",
					);
		}
		case "submitted": {
			const t = tender(change.tenderId);
			const bid = { ...(t?.bid ?? newBid(change.tenderId)) };
			bid.bid_status = "submitted";
			bid.submitted_at = now;
			bid.emd_paid = true;
			changeTender(change.tenderId, { bid }, log);
			return say(
				lang,
				"लिख लिया: submit हो गया। Result आने पर बताइए।",
				"రాశాను: submit అయింది. ఫలితం వచ్చాక చెప్పండి.",
				"ಬರೆದುಕೊಂಡೆ: submit ಆಯಿತು. ಫಲಿತಾಂಶ ಬಂದಾಗ ಹೇಳಿ.",
				"Recorded as submitted. Tell me when the result comes.",
			);
		}
		case "won": {
			const t = tender(change.tenderId);
			const bid = { ...(t?.bid ?? newBid(change.tenderId)) };
			bid.bid_status = "awarded";
			bid.result = "won";
			bid.awarded_value = change.value;
			changeTender(change.tenderId, { bid }, log);
			return say(
				lang,
				`बधाई हो! ${amount(change.value, "hi")} पर जीत लिख ली।`,
				`అభినందనలు! ${amount(change.value, "te")}కి గెలుపు రాశాను.`,
				`ಅಭಿನಂದನೆಗಳು! ${amount(change.value, "kn")}ಗೆ ಗೆಲುವು ಬರೆದುಕೊಂಡೆ.`,
				`Congratulations! Recorded as won at ${amount(change.value, "en")}.`,
			);
		}
		case "lost": {
			const t = tender(change.tenderId);
			const bid = { ...(t?.bid ?? newBid(change.tenderId)) };
			bid.bid_status = "lost";
			bid.result = "lost";
			bid.our_rank = change.rank;
			changeTender(change.tenderId, { bid }, log);
			return say(
				lang,
				`लिख लिया: ${change.rank} नंबर पर रहे।${bid.emd_paid ? " EMD वापस आना है।" : ""}`,
				`రాశాను: ${change.rank}వ స్థానం.${bid.emd_paid ? " EMD తిరిగి రావాలి." : ""}`,
				`ಬರೆದುಕೊಂಡೆ: ${change.rank}ನೇ ಸ್ಥಾನ.${bid.emd_paid ? " EMD ವಾಪಸ್ ಬರಬೇಕು." : ""}`,
				`Recorded: placed ${change.rank}.${bid.emd_paid ? " The EMD is due back." : ""}`,
			);
		}
		case "start_agent": {
			const t = tender(change.tenderId);
			const bid = { ...(t?.bid ?? newBid(change.tenderId)) };
			bid.agent_job = {
				job_id: `JOB-${Date.now().toString(36).toUpperCase()}`,
				started_at: now,
				mode: "sample",
			};
			if (bid.bid_status === "draft") bid.bid_status = "details_complete";
			changeTender(
				change.tenderId,
				{ status: "kept", kept_at: t?.kept_at ?? now, bid },
				log,
			);
			return say(
				lang,
				"Bid Manager शुरू हो गया। इस prototype में यह नमूना job है; bid platform जुड़ने पर असली job चलेगा। Agent जो भी पूछेगा, 'मेरे पास क्या pending है' में आएगा।",
				"Bid Manager ప్రారంభమైంది. ఈ prototypeలో ఇది నమూనా job; bid platform కలిసినప్పుడు నిజమైన job నడుస్తుంది. Agent అడిగేవి 'నా దగ్గర ఏమి పెండింగ్ ఉంది'లో వస్తాయి.",
				"Bid Manager ಶುರುವಾಯಿತು. ಈ prototypeನಲ್ಲಿ ಇದು ಮಾದರಿ job; bid platform ಜೋಡಿಸಿದಾಗ ನಿಜವಾದ job ನಡೆಯುತ್ತದೆ. Agent ಕೇಳುವುದೆಲ್ಲ 'ನನ್ನ ಹತ್ತಿರ ಏನು ಬಾಕಿ ಇದೆ' ಎಂಬಲ್ಲಿ ಬರುತ್ತದೆ.",
				"The Bid Manager has started. In this prototype it is a sample job; with the bid platform connected it runs the real job. Anything the agent asks will be in 'what is pending for me'.",
			);
		}
		case "approve":
		case "reject": {
			const yes = change.kind === "approve";
			changeRequest(
				change.requestId,
				{ status: yes ? "approved" : "rejected", answered_at: now },
				log,
			);
			return yes
				? say(
						lang,
						"मंज़ूर कर दिया। Agent को बता दिया।",
						"ఆమోదించాను. Agentకు తెలియజేశాను.",
						"ಅನುಮೋದಿಸಿದೆ. Agentಗೆ ತಿಳಿಸಿದೆ.",
						"Approved. The agent has been told.",
					)
				: say(
						lang,
						"मना कर दिया। Agent को बता दिया।",
						"తిరస్కరించాను. Agentకు తెలియజేశాను.",
						"ತಿರಸ್ಕರಿಸಿದೆ. Agentಗೆ ತಿಳಿಸಿದೆ.",
						"Rejected. The agent has been told.",
					);
		}
		case "reset":
			resetDemo();
			return say(
				lang,
				"Demo शुरू से। सारे sample tender वापस आ गए।",
				"Demo మొదటి నుండి. అన్ని sample టెండర్లు తిరిగి వచ్చాయి.",
				"Demo ಮೊದಲಿನಿಂದ. ಎಲ್ಲಾ sample ಟೆಂಡರ್‌ಗಳು ವಾಪಸ್ ಬಂದಿವೆ.",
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
		"ಸರಿ, ಏನೂ ಬದಲಾಯಿಸಿಲ್ಲ.",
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
