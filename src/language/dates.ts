// A day in a spoken sentence: "aaj", "kal", "parson", "3 December", "December 3న", "शुक्रवार", "this
// Friday", in English, Telugu, Hindi (and Kannada, kept in the engine). Used for "what closes on that day?",
// and to make the question each day of the deadline strip asks when tapped. India time throughout.
import type { Language } from "@/domain/types";
import { hasAny } from "./normalize";
import { plainNumbers } from "./numbers";

export type DayRef =
	| { kind: "offset"; days: number }
	| { kind: "date"; day: number; month: number }
	| { kind: "weekday"; weekday: number };

const TODAY = ["aaj", "today", "आज", "ఈ రోజు", "ఈరోజు", "ಇಂದು", "ಇವತ್ತು"];
const TOMORROW = ["kal", "tomorrow", "कल", "రేపు", "ನಾಳೆ"];
const DAY_AFTER = [
	"parson",
	"parso",
	"day after tomorrow",
	"परसों",
	"ఎల్లుండి",
	"ನಾಡಿದ್ದು",
];

/** Month names by number (1–12), as said or typed in each language. */
const MONTHS: string[][] = [
	["january", "jan", "जनवरी", "జనవరి", "ಜನವರಿ"],
	["february", "feb", "फरवरी", "फ़रवरी", "ఫిబ్రవరి", "ಫೆಬ್ರವರಿ"],
	["march", "mar", "मार्च", "మార్చి", "ಮಾರ್ಚ್"],
	["april", "apr", "अप्रैल", "ఏప్రిల్", "ಏಪ್ರಿಲ್"],
	["may", "मई", "మే", "ಮೇ"],
	["june", "jun", "जून", "జూన్", "ಜೂನ್"],
	["july", "jul", "जुलाई", "జూలై", "ಜುಲೈ"],
	["august", "aug", "अगस्त", "ఆగస్టు", "ఆగస్ట్", "ಆಗಸ್ಟ್"],
	["september", "sep", "sept", "सितंबर", "सितम्बर", "సెప్టెంబర్", "ಸೆಪ್ಟೆಂಬರ್"],
	["october", "oct", "अक्टूबर", "అక్టోబర్", "ಅಕ್ಟೋಬರ್"],
	["november", "nov", "नवंबर", "नवम्बर", "నవంబర్", "ನವೆಂಬರ್"],
	["december", "dec", "दिसंबर", "दिसम्बर", "डिसेंबर", "డిసెంబర్", "ಡಿಸೆಂಬರ್"],
];

/** Weekday names, Sunday = 0. */
const WEEKDAYS: string[][] = [
	["sunday", "ravivar", "itvar", "रविवार", "इतवार", "ఆదివారం", "ಭಾನುವಾರ"],
	["monday", "somvar", "सोमवार", "సోమవారం", "ಸೋಮವಾರ"],
	["tuesday", "mangalvar", "मंगलवार", "మంగళవారం", "ಮಂಗಳವಾರ"],
	["wednesday", "budhvar", "बुधवार", "బుధవారం", "ಬುಧವಾರ"],
	[
		"thursday",
		"guruvar",
		"brihaspativar",
		"गुरुवार",
		"बृहस्पतिवार",
		"గురువారం",
		"ಗುರುವಾರ",
	],
	["friday", "shukravar", "शुक्रवार", "శుక్రవారం", "ಶುಕ್ರವಾರ"],
	["saturday", "shanivar", "शनिवार", "శనివారం", "ಶನಿವಾರ"],
];

/** "tarikh": a date in this month (or the next, if it has passed). */
const DATE_WORDS = ["tarikh", "tareekh", "तारीख", "తారీఖు", "తేదీ", "ದಿನಾಂಕ"];

/** The number said next to a month (before or after it): "3 december", "december 3న", "teen december". */
function numberNear(words: string[], at: number, text: string): number | null {
	const nums = plainNumbers(text);
	for (const k of [at - 1, at + 1]) {
		const w = words[k];
		if (!w) continue;
		const digits = /^(\d{1,2})(?!\d)/.exec(w);
		if (digits) return Number(digits[1]);
		const n = nums.find((x) => x.index === k);
		if (n) return n.value;
	}
	return null;
}

function indexOfWord(words: string[], names: string[]): number {
	return words.findIndex((w) =>
		names.some((n) => w === n || (/[ऀ-ॿఀ-౿ಀ-೿]$/.test(n) && w.startsWith(n))),
	);
}

/** The day a normalised sentence names, or null. */
export function findDay(text: string): DayRef | null {
	const words = text.split(" ");
	for (let m = 0; m < MONTHS.length; m++) {
		const at = indexOfWord(words, MONTHS[m]);
		// "may" is also an English word: only a month with a number beside it.
		if (at < 0) continue;
		const day = numberNear(words, at, text);
		if (day && day >= 1 && day <= 31)
			return { kind: "date", day, month: m + 1 };
	}
	const dateWord = indexOfWord(words, DATE_WORDS);
	if (dateWord >= 0) {
		const day = numberNear(words, dateWord, text);
		if (day && day >= 1 && day <= 31) return { kind: "date", day, month: 0 };
	}
	for (let d = 0; d < WEEKDAYS.length; d++)
		if (indexOfWord(words, WEEKDAYS[d]) >= 0)
			return { kind: "weekday", weekday: d };
	if (hasAny(text, DAY_AFTER)) return { kind: "offset", days: 2 };
	if (hasAny(text, TOMORROW)) return { kind: "offset", days: 1 };
	if (hasAny(text, TODAY)) return { kind: "offset", days: 0 };
	return null;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const IST = 5.5 * 60 * 60 * 1000;

/** Today's calendar date in India. */
function istToday(now: Date): { y: number; m: number; d: number; wd: number } {
	const t = new Date(now.getTime() + IST);
	return {
		y: t.getUTCFullYear(),
		m: t.getUTCMonth() + 1,
		d: t.getUTCDate(),
		wd: t.getUTCDay(),
	};
}

const dayNumber = (y: number, m: number, d: number) =>
	Math.floor(Date.UTC(y, m - 1, d) / DAY_MS);

/**
 * Days from today to the day named: 0 today, 1 tomorrow. A weekday is the next one (today counts). A date
 * without a year is this year's, or next year's when it is more than two months past.
 */
export function daysUntil(ref: DayRef, now: Date = new Date()): number {
	const t = istToday(now);
	if (ref.kind === "offset") return ref.days;
	if (ref.kind === "weekday") return (ref.weekday - t.wd + 7) % 7;
	const today = dayNumber(t.y, t.m, t.d);
	let month = ref.month;
	let year = t.y;
	if (month === 0) {
		// "3 tarikh": this month's, or next month's if it has passed.
		month = ref.day >= t.d ? t.m : (t.m % 12) + 1;
		if (month < t.m) year += 1;
	}
	let diff = dayNumber(year, month, ref.day) - today;
	if (diff < -60) diff = dayNumber(year + 1, month, ref.day) - today;
	return diff;
}

/** The date in India time, a number of days from today, as an ISO string at noon (safe to format). */
export function dayFromToday(days: number, now: Date = new Date()): string {
	const t = istToday(now);
	return new Date(Date.UTC(t.y, t.m - 1, t.d + days, 6, 30)).toISOString();
}

const MONTH_EN = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December",
];
const MONTH_TE = [
	"జనవరి",
	"ఫిబ్రవరి",
	"మార్చి",
	"ఏప్రిల్",
	"మే",
	"జూన్",
	"జూలై",
	"ఆగస్టు",
	"సెప్టెంబర్",
	"అక్టోబర్",
	"నవంబర్",
	"డిసెంబర్",
];
const MONTH_KN = [
	"ಜನವರಿ",
	"ಫೆಬ್ರವರಿ",
	"ಮಾರ್ಚ್",
	"ಏಪ್ರಿಲ್",
	"ಮೇ",
	"ಜೂನ್",
	"ಜುಲೈ",
	"ಆಗಸ್ಟ್",
	"ಸೆಪ್ಟೆಂಬರ್",
	"ಅಕ್ಟೋಬರ್",
	"ನವೆಂಬರ್",
	"ಡಿಸೆಂಬರ್",
];

/** The question a day on the deadline strip asks when tapped, as a person would say it. */
export function closingQuestion(
	days: number,
	lang: Language,
	now: Date = new Date(),
): string {
	const d = new Date(dayFromToday(days, now));
	const n = d.getUTCDate();
	const m = d.getUTCMonth();
	switch (lang) {
		case "hi":
			if (days === 0) return "Aaj kaun se tender band ho rahe hain?";
			if (days === 1) return "Kal kaun se tender band ho rahe hain?";
			return `${n} ${MONTH_EN[m]} ko kaun se tender band ho rahe hain?`;
		case "te":
			if (days === 0) return "ఈ రోజు ఏ టెండర్లు ముగుస్తాయి?";
			if (days === 1) return "రేపు ఏ టెండర్లు ముగుస్తాయి?";
			return `${MONTH_TE[m]} ${n}న ఏ టెండర్లు ముగుస్తాయి?`;
		case "kn":
			if (days === 0) return "ಇಂದು ಯಾವ ಟೆಂಡರ್‌ಗಳು ಮುಗಿಯುತ್ತವೆ?";
			if (days === 1) return "ನಾಳೆ ಯಾವ ಟೆಂಡರ್‌ಗಳು ಮುಗಿಯುತ್ತವೆ?";
			return `${MONTH_KN[m]} ${n}ರಂದು ಯಾವ ಟೆಂಡರ್‌ಗಳು ಮುಗಿಯುತ್ತವೆ?`;
		default:
			if (days === 0) return "Which tenders close today?";
			if (days === 1) return "Which tenders close tomorrow?";
			return `Which tenders close on ${n} ${MONTH_EN[m]}?`;
	}
}
