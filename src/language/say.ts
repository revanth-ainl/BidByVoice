// How replies are worded and spoken in each language (F15): amounts in crore / lakh / hazaar, dates
// with the weekday and the days left, urgency first. Hindi replies are in Devanagari (it sounds right with
// Hindi voices), keeping the English words people use (tender, EMD, match). Telugu replies in Telugu, Kannada in Kannada.
import type { Check, Language, Profile, ScoredTender } from "@/domain/types";

type Words = { crore: string; lakh: string; thousand: string; rupees: string };

const UNITS: Record<Language, Words> = {
	hi: { crore: "करोड़", lakh: "लाख", thousand: "हज़ार", rupees: "रुपये" },
	te: { crore: "కోట్లు", lakh: "లక్షలు", thousand: "వేలు", rupees: "రూపాయలు" },
	kn: { crore: "ಕೋಟಿ", lakh: "ಲಕ್ಷ", thousand: "ಸಾವಿರ", rupees: "ರೂಪಾಯಿ" },
	en: { crore: "crore", lakh: "lakh", thousand: "thousand", rupees: "rupees" },
};

/** 28926880 → "2 करोड़ 89 लाख"; 240000 → "2 लाख 40 हज़ार"; 57000 → "57 हज़ार". */
export function amount(rupees: number, lang: Language): string {
	const u = UNITS[lang];
	const r = Math.round(rupees);
	// Telugu uses the singular for one: 1 కోటి, 1 లక్ష.
	const croreW = (n: number) => (lang === "te" && n === 1 ? "కోటి" : u.crore);
	const lakhW = (n: number) => (lang === "te" && n === 1 ? "లక్ష" : u.lakh);
	if (r >= 1_00_00_000) {
		let crores = Math.floor(r / 1_00_00_000);
		let lakhs = Math.round((r % 1_00_00_000) / 1_00_000);
		if (lakhs === 100) {
			crores += 1;
			lakhs = 0;
		}
		return lakhs
			? `${crores} ${croreW(crores)} ${lakhs} ${lakhW(lakhs)}`
			: `${crores} ${croreW(crores)}`;
	}
	if (r >= 1_00_000) {
		let lakhs = Math.floor(r / 1_00_000);
		let thousands = Math.round((r % 1_00_000) / 1_000);
		if (thousands === 100) {
			lakhs += 1;
			thousands = 0;
		}
		return thousands
			? `${lakhs} ${lakhW(lakhs)} ${thousands} ${u.thousand}`
			: `${lakhs} ${lakhW(lakhs)}`;
	}
	if (r >= 1_000) return `${Math.round(r / 1_000)} ${u.thousand}`;
	return `${r} ${u.rupees}`;
}

const LOCALE: Record<Language, string> = {
	hi: "hi-IN",
	te: "te-IN",
	kn: "kn-IN",
	en: "en-IN",
};

/** "3 दिसंबर, बुधवार" */
export function day(iso: string, lang: Language): string {
	const d = new Date(iso);
	const date = new Intl.DateTimeFormat(LOCALE[lang], {
		day: "numeric",
		month: "long",
		timeZone: "Asia/Kolkata",
	}).format(d);
	const weekday = new Intl.DateTimeFormat(LOCALE[lang], {
		weekday: "long",
		timeZone: "Asia/Kolkata",
	}).format(d);
	return `${date}, ${weekday}`;
}

/** "5 दिन बाकी", "कल", "परसों", "आज बंद", "बंद हो चुका". */
export function daysLeft(days: number, lang: Language): string {
	const t = {
		hi: {
			closed: "बंद हो चुका",
			today: "आज बंद",
			one: "कल बंद",
			two: "परसों बंद",
			n: (n: number) => `${n} दिन बाकी`,
		},
		te: {
			closed: "ముగిసింది",
			today: "ఈ రోజు ముగుస్తుంది",
			one: "రేపు ముగుస్తుంది",
			two: "ఎల్లుండి ముగుస్తుంది",
			n: (n: number) => `${n} రోజులు మిగిలాయి`,
		},
		kn: {
			closed: "ಮುಗಿದಿದೆ",
			today: "ಇಂದು ಮುಗಿಯುತ್ತದೆ",
			one: "ನಾಳೆ ಮುಗಿಯುತ್ತದೆ",
			two: "ನಾಡಿದ್ದು ಮುಗಿಯುತ್ತದೆ",
			n: (n: number) => `${n} ದಿನ ಉಳಿದಿದೆ`,
		},
		en: {
			closed: "already closed",
			today: "closes today",
			one: "closes tomorrow",
			two: "closes in 2 days",
			n: (n: number) => `${n} days left`,
		},
	}[lang];
	if (days < 0) return t.closed;
	if (days === 0) return t.today;
	if (days === 1) return t.one;
	if (days === 2) return t.two;
	return t.n(days);
}

const ORD: Record<Language, (n: number) => string> = {
	hi: (n) =>
		["", "पहला", "दूसरा", "तीसरा", "चौथा", "पाँचवाँ", "छठा"][n] ?? `${n} नंबर`,
	te: (n) => ["", "మొదటిది", "రెండోది", "మూడోది", "నాలుగోది", "ఐదోది", "ఆరోది"][n] ?? `${n}వది`,
	kn: (n) =>
		["", "ಮೊದಲನೆಯದು", "ಎರಡನೆಯದು", "ಮೂರನೆಯದು", "ನಾಲ್ಕನೆಯದು", "ಐದನೆಯದು", "ಆರನೆಯದು"][n] ??
		`${n}ನೆಯದು`,
	en: (n) =>
		["", "First", "Second", "Third", "Fourth", "Fifth", "Sixth"][n] ??
		`Number ${n}`,
};

/** A short name for a tender: "GHMC ka CCTV tender". */
export function tenderName(t: ScoredTender, lang: Language): string {
	const subject = t.category;
	if (lang === "hi") return `${t.buyer_short} वाला ${subject} tender`;
	if (lang === "te") return `${t.buyer_short} ${subject} టెండర్`;
	if (lang === "kn") return `${t.buyer_short} ${subject} ಟೆಂಡರ್`;
	return `the ${t.buyer_short} ${subject} tender`;
}

/** One list item, kept short (F14): position, buyer, item, value, days left, match %. */
export function listItem(t: ScoredTender, n: number, lang: Language): string {
	const urgent = t.days_to_close >= 0 && t.days_to_close < 3;
	if (lang === "hi")
		return `${ORD.hi(n)}: ${t.buyer_short}, ${t.title}। ${amount(t.value, "hi")}, ${daysLeft(t.days_to_close, "hi")}${urgent ? ", जल्दी" : ""}। ${t.score}% match।`;
	if (lang === "te")
		return `${ORD.te(n)}: ${t.buyer_short}, ${t.title}. ${amount(t.value, "te")}, ${daysLeft(t.days_to_close, "te")}. ${t.score}% match.`;
	if (lang === "kn")
		return `${ORD.kn(n)}: ${t.buyer_short}, ${t.title}. ${amount(t.value, "kn")}, ${daysLeft(t.days_to_close, "kn")}${urgent ? ", ತುರ್ತು" : ""}. ${t.score}% match.`;
	return `${ORD.en(n)}: ${t.buyer_short}, ${t.title}. ${amount(t.value, "en")}, ${daysLeft(t.days_to_close, "en")}${urgent ? ", urgent" : ""}. ${t.score}% match.`;
}

/** Each check, as a spoken reason. */
export function checkWords(
	c: Check,
	t: ScoredTender,
	p: Profile,
	lang: Language,
): string {
	const v = (n: number) => amount(n, lang);
	const hits = (c.data.hits as string[] | undefined)?.join(", ") ?? "";
	const range =
		p.value_min !== null && p.value_max !== null
			? `${v(p.value_min)} – ${v(p.value_max)}`
			: "";
	const T = {
		hi: {
			category: {
				pass: `${hits} आपका काम है`,
				fail: `${t.category} आपके काम में नहीं है`,
			},
			excluded: { fail: `${hits} आप नहीं करते` },
			value: {
				pass: `value ${v(t.value)}, आपकी range ${range} में`,
				above: `value ${v(t.value)}, आपकी range से ज़्यादा`,
				below: `value ${v(t.value)}, आपकी range से कम`,
			},
			emd: {
				pass: `EMD ${v(t.emd)}, आपकी limit के अंदर`,
				fail: `EMD ${v(t.emd)}, आपकी limit ${p.emd_max ? v(p.emd_max) : ""} से ज़्यादा`,
			},
			location: {
				pass: `${t.location}, ${t.state} में है`,
				fail: `${t.state} आपके states में नहीं है`,
			},
			time: {
				pass: daysLeft(t.days_to_close, "hi"),
				fail: `समय कम है: ${daysLeft(t.days_to_close, "hi")}`,
			},
			unknown: "यह पता नहीं",
		},
		te: {
			category: {
				pass: `${hits} మీ పని`,
				fail: `${t.category} మీ పనిలో లేదు`,
			},
			excluded: { fail: `${hits} మీరు చేయరు` },
			value: {
				pass: `విలువ ${v(t.value)}, మీ పరిధిలో ఉంది`,
				above: `విలువ ${v(t.value)}, మీ పరిధి కంటే ఎక్కువ`,
				below: `విలువ ${v(t.value)}, మీ పరిధి కంటే తక్కువ`,
			},
			emd: {
				pass: `EMD ${v(t.emd)}, మీ పరిమితిలో ఉంది`,
				fail: `EMD ${v(t.emd)}, మీ పరిమితి కంటే ఎక్కువ`,
			},
			location: {
				pass: `${t.location}, ${t.state}లో ఉంది`,
				fail: `${t.state} మీ రాష్ట్రాల్లో లేదు`,
			},
			time: {
				pass: daysLeft(t.days_to_close, "te"),
				fail: `సమయం తక్కువ: ${daysLeft(t.days_to_close, "te")}`,
			},
			unknown: "తెలియదు",
		},
		kn: {
			category: {
				pass: `${hits} ನಿಮ್ಮ ಕೆಲಸ`,
				fail: `${t.category} ನಿಮ್ಮ ಕೆಲಸದಲ್ಲಿ ಇಲ್ಲ`,
			},
			excluded: { fail: `${hits} ನೀವು ಮಾಡುವುದಿಲ್ಲ` },
			value: {
				pass: `ಮೌಲ್ಯ ${v(t.value)}, ನಿಮ್ಮ ವ್ಯಾಪ್ತಿಯಲ್ಲಿದೆ`,
				above: `ಮೌಲ್ಯ ${v(t.value)}, ನಿಮ್ಮ ವ್ಯಾಪ್ತಿಗಿಂತ ಹೆಚ್ಚು`,
				below: `ಮೌಲ್ಯ ${v(t.value)}, ನಿಮ್ಮ ವ್ಯಾಪ್ತಿಗಿಂತ ಕಡಿಮೆ`,
			},
			emd: {
				pass: `EMD ${v(t.emd)}, ನಿಮ್ಮ ಮಿತಿಯೊಳಗಿದೆ`,
				fail: `EMD ${v(t.emd)}, ನಿಮ್ಮ ಮಿತಿಗಿಂತ ಹೆಚ್ಚು`,
			},
			location: {
				pass: `${t.location}, ${t.state}ನಲ್ಲಿದೆ`,
				fail: `${t.state} ನಿಮ್ಮ ರಾಜ್ಯಗಳಲ್ಲಿ ಇಲ್ಲ`,
			},
			time: {
				pass: daysLeft(t.days_to_close, "kn"),
				fail: `ಸಮಯ ಕಡಿಮೆ: ${daysLeft(t.days_to_close, "kn")}`,
			},
			unknown: "ಗೊತ್ತಿಲ್ಲ",
		},
		en: {
			category: {
				pass: `${hits} is your line of work`,
				fail: `${t.category} is not in what you do`,
			},
			excluded: { fail: `you don't do ${hits}` },
			value: {
				pass: `the value, ${v(t.value)}, is in your range`,
				above: `the value, ${v(t.value)}, is above your range`,
				below: `the value, ${v(t.value)}, is below your range`,
			},
			emd: {
				pass: `the EMD, ${v(t.emd)}, is within your limit`,
				fail: `the EMD, ${v(t.emd)}, is above your limit`,
			},
			location: {
				pass: `it is in ${t.location}, ${t.state}`,
				fail: `${t.state} is outside your states`,
			},
			time: {
				pass: daysLeft(t.days_to_close, "en"),
				fail: `little time: it ${daysLeft(t.days_to_close, "en")}`,
			},
			unknown: "not known",
		},
	}[lang];

	if (c.result === "unknown") return T.unknown;
	switch (c.name) {
		case "category":
			return c.result === "pass" ? T.category.pass : T.category.fail;
		case "excluded":
			return T.excluded.fail;
		case "value":
			return c.result === "pass"
				? T.value.pass
				: c.data.direction === "above"
					? T.value.above
					: T.value.below;
		case "emd":
			return c.result === "pass" ? T.emd.pass : T.emd.fail;
		case "location":
			return c.result === "pass" ? T.location.pass : T.location.fail;
		case "time":
			return c.result === "pass" ? T.time.pass : T.time.fail;
	}
}

/** Join a list the way each language does: "A, B और C". */
export function joinList(items: string[], lang: Language): string {
	if (items.length <= 1) return items.join("");
	const and = { hi: "और", te: "మరియు", kn: "ಮತ್ತು", en: "and" }[lang];
	return `${items.slice(0, -1).join(", ")} ${and} ${items[items.length - 1]}`;
}
