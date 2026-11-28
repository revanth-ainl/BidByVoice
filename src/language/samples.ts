// Sample sentences (task 47): the Module 1 flow, in each language. A tap runs them exactly as if spoken.
import type { Language } from "@/domain/types";

export type SampleKey =
	| "briefing"
	| "list"
	| "more"
	| "why"
	| "filter"
	| "detail"
	| "about"
	| "keep"
	| "yes"
	| "no"
	| "not_for_us"
	| "search"
	| "undo"
	| "clear"
	| "profile"
	| "profile_set"
	| "restore"
	| "help";

export const SAMPLES: Record<SampleKey, Record<Language, string>> = {
	briefing: {
		hi: "Aaj ka bid haal batao",
		te: "ఈ రోజు బిడ్ సమాచారం చెప్పు",
		en: "What's today's bid update?",
	},
	list: {
		hi: "Naye tender batao",
		te: "కొత్త టెండర్లు చెప్పు",
		en: "Read the new tenders",
	},
	more: { hi: "Aur batao", te: "ఇంకా చెప్పు", en: "Next" },
	why: {
		hi: "Doosra wala match kyun hai?",
		te: "రెండోది ఎందుకు సరిపోతుంది?",
		en: "Why is the second one a match?",
	},
	filter: {
		hi: "Sirf 50 lakh se upar wale, is hafte band hone wale",
		te: "50 లక్షల పైన, ఈ వారం ముగిసేవి మాత్రమే",
		en: "Only above 50 lakh, closing this week",
	},
	detail: {
		hi: "GHMC wale ki EMD kitni hai?",
		te: "GHMC టెండర్ EMD ఎంత?",
		en: "What is the EMD of the GHMC one?",
	},
	about: {
		hi: "Pehle wale ke baare mein batao",
		te: "మొదటిది గురించి చెప్పు",
		en: "Tell me about the first one",
	},
	keep: { hi: "Isko rakh lo", te: "దీన్ని ఉంచు", en: "Keep this one" },
	yes: { hi: "Haan", te: "అవును", en: "Yes" },
	no: { hi: "Nahi", te: "వద్దు", en: "No" },
	not_for_us: {
		hi: "Teesra wala hamare liye nahi, value bahut kam hai",
		te: "మూడోది మనకు వద్దు, విలువ తక్కువ",
		en: "The third one is not for us, value too low",
	},
	search: {
		hi: "Naye tender dhoondo",
		te: "కొత్త టెండర్లు వెతుకు",
		en: "Search for new tenders",
	},
	undo: { hi: "Wapas karo", te: "రద్దు చెయ్యి", en: "Undo" },
	clear: { hi: "Filter hatao", te: "అన్నీ చూపించు", en: "Clear filters" },
	profile: {
		hi: "Hamari profile batao",
		te: "మన profile చెప్పు",
		en: "Read our profile",
	},
	profile_set: {
		hi: "Hum CCTV aur networking ka kaam karte hain, 10 lakh se 2 crore tak",
		te: "మేము CCTV, networking పని చేస్తాము, 10 లక్షల నుండి 2 కోట్ల వరకు",
		en: "We do CCTV and networking, 10 lakh to 2 crore",
	},
	restore: {
		hi: "Wapas lao",
		te: "తిరిగి తీసుకురా",
		en: "Bring it back",
	},
	help: { hi: "Kya bol sakte hain?", te: "సహాయం", en: "What can I say?" },
};

/** The order of the Module 1 core flow (task 35), for the sample buttons. */
export const FLOW: SampleKey[] = [
	"profile_set",
	"briefing",
	"list",
	"more",
	"why",
	"filter",
	"clear",
	"detail",
	"keep",
	"not_for_us",
	"search",
	"undo",
	"profile",
	"help",
];
