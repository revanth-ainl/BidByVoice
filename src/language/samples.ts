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
	| "eligible"
	| "go"
	| "nogo"
	| "pending"
	| "approve"
	| "reject"
	| "submitted"
	| "won"
	| "lost"
	| "status"
	| "deadlines"
	| "emd"
	| "agent"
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
	eligible: {
		hi: "Kya hum eligible hain?",
		te: "మనం అర్హులమా?",
		en: "Are we eligible?",
	},
	go: {
		hi: "Is mein Go karo, margin achha hai",
		te: "దీనికి గో, margin బాగుంది",
		en: "Go on this one, the margin is good",
	},
	nogo: {
		hi: "No-Go, EMD zyada hai",
		te: "నో గో, EMD ఎక్కువ",
		en: "No-Go, the EMD is too high",
	},
	pending: {
		hi: "Mere paas kya pending hai?",
		te: "నా దగ్గర ఏమి పెండింగ్ ఉంది?",
		en: "What is pending for me?",
	},
	approve: {
		hi: "Pehla approve karo",
		te: "మొదటిది ఆమోదించు",
		en: "Approve the first",
	},
	reject: { hi: "Reject karo", te: "తిరస్కరించు", en: "Reject it" },
	submitted: {
		hi: "TGTS wala tender submit ho gaya",
		te: "TGTS టెండర్ submit అయింది",
		en: "The TGTS tender is submitted",
	},
	won: {
		hi: "GHMC wala mil gaya, 42 lakh",
		te: "GHMC టెండర్ వచ్చింది, 42 లక్షలు",
		en: "We won the GHMC one, 42 lakh",
	},
	lost: {
		hi: "Haar gaye, doosre number par aaye",
		te: "ఓడిపోయాం, రెండో స్థానం",
		en: "We lost, we came second",
	},
	status: {
		hi: "Kaun se bid chal rahe hain?",
		te: "నడుస్తున్న బిడ్లు ఏవి?",
		en: "Which bids are running?",
	},
	deadlines: {
		hi: "Is hafte kaun si deadline hai?",
		te: "ఈ వారం గడువులు ఏవి?",
		en: "Which deadlines are this week?",
	},
	emd: {
		hi: "Kaun se EMD wapas aane hain?",
		te: "ఏ EMDలు తిరిగి రావాలి?",
		en: "Which EMDs are due back?",
	},
	agent: {
		hi: "Is tender par kaam shuru karo",
		te: "ఈ టెండర్‌పై పని మొదలుపెట్టు",
		en: "Start work on this tender",
	},
	help: { hi: "Kya bol sakte hain?", te: "సహాయం", en: "What can I say?" },
};

/** What to offer before anything is said: the core flows (tasks 2 and 35) and the status questions. */
export const FLOW: SampleKey[] = [
	"briefing",
	"list",
	"why",
	"keep",
	"eligible",
	"go",
	"agent",
	"pending",
	"status",
	"deadlines",
	"emd",
	"search",
	"profile_set",
	"help",
];
