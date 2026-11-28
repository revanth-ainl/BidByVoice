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
		kn: "ಇವತ್ತಿನ ಬಿಡ್ ಮಾಹಿತಿ ಹೇಳಿ",
		en: "What's today's bid update?",
	},
	list: {
		hi: "Naye tender batao",
		te: "కొత్త టెండర్లు చెప్పు",
		kn: "ಹೊಸ ಟೆಂಡರ್‌ಗಳನ್ನು ಹೇಳಿ",
		en: "Read the new tenders",
	},
	more: { hi: "Aur batao", te: "ఇంకా చెప్పు", kn: "ಇನ್ನೂ ಹೇಳಿ", en: "Next" },
	why: {
		hi: "Doosra wala match kyun hai?",
		te: "రెండోది ఎందుకు సరిపోతుంది?",
		kn: "ಎರಡನೆಯದು ಯಾಕೆ ಹೊಂದುತ್ತದೆ?",
		en: "Why is the second one a match?",
	},
	filter: {
		hi: "Sirf 50 lakh se upar wale, is hafte band hone wale",
		te: "50 లక్షల పైన, ఈ వారం ముగిసేవి మాత్రమే",
		kn: "50 ಲಕ್ಷಕ್ಕಿಂತ ಮೇಲೆ, ಈ ವಾರ ಮುಗಿಯುವವು ಮಾತ್ರ",
		en: "Only above 50 lakh, closing this week",
	},
	detail: {
		hi: "GHMC wale ki EMD kitni hai?",
		te: "GHMC టెండర్ EMD ఎంత?",
		kn: "GHMC ಟೆಂಡರ್ EMD ಎಷ್ಟು?",
		en: "What is the EMD of the GHMC one?",
	},
	about: {
		hi: "Pehle wale ke baare mein batao",
		te: "మొదటిది గురించి చెప్పు",
		kn: "ಮೊದಲನೆಯದರ ಬಗ್ಗೆ ಹೇಳಿ",
		en: "Tell me about the first one",
	},
	keep: {
		hi: "Isko rakh lo",
		te: "దీన్ని ఉంచు",
		kn: "ಇದನ್ನು ಇಟ್ಟುಕೊಳ್ಳಿ",
		en: "Keep this one",
	},
	yes: { hi: "Haan", te: "అవును", kn: "ಹೌದು", en: "Yes" },
	no: { hi: "Nahi", te: "వద్దు", kn: "ಬೇಡ", en: "No" },
	not_for_us: {
		hi: "Teesra wala hamare liye nahi, value bahut kam hai",
		te: "మూడోది మనకు వద్దు, విలువ తక్కువ",
		kn: "ಮೂರನೆಯದು ನಮಗೆ ಬೇಡ, ಮೌಲ್ಯ ಕಡಿಮೆ",
		en: "The third one is not for us, value too low",
	},
	search: {
		hi: "Naye tender dhoondo",
		te: "కొత్త టెండర్లు వెతుకు",
		kn: "ಹೊಸ ಟೆಂಡರ್‌ಗಳನ್ನು ಹುಡುಕಿ",
		en: "Search for new tenders",
	},
	undo: { hi: "Wapas karo", te: "రద్దు చెయ్యి", kn: "ರದ್ದು ಮಾಡಿ", en: "Undo" },
	clear: {
		hi: "Filter hatao",
		te: "అన్నీ చూపించు",
		kn: "ಎಲ್ಲವನ್ನೂ ತೋರಿಸಿ",
		en: "Clear filters",
	},
	profile: {
		hi: "Hamari profile batao",
		te: "మన profile చెప్పు",
		kn: "ನಮ್ಮ profile ಹೇಳಿ",
		en: "Read our profile",
	},
	profile_set: {
		hi: "Hum CCTV aur networking ka kaam karte hain, 10 lakh se 2 crore tak",
		te: "మేము CCTV, networking పని చేస్తాము, 10 లక్షల నుండి 2 కోట్ల వరకు",
		kn: "ನಾವು CCTV, networking ಕೆಲಸ ಮಾಡುತ್ತೇವೆ, 10 ಲಕ್ಷದಿಂದ 2 ಕೋಟಿವರೆಗೆ",
		en: "We do CCTV and networking, 10 lakh to 2 crore",
	},
	restore: {
		hi: "Wapas lao",
		te: "తిరిగి తీసుకురా",
		kn: "ವಾಪಸ್ ತನ್ನಿ",
		en: "Bring it back",
	},
	eligible: {
		hi: "Kya hum eligible hain?",
		te: "మనం అర్హులమా?",
		kn: "ನಾವು ಅರ್ಹರಾ?",
		en: "Are we eligible?",
	},
	go: {
		hi: "Is mein Go karo, margin achha hai",
		te: "దీనికి గో, margin బాగుంది",
		kn: "ಇದಕ್ಕೆ ಗೋ, margin ಚೆನ್ನಾಗಿದೆ",
		en: "Go on this one, the margin is good",
	},
	nogo: {
		hi: "No-Go, EMD zyada hai",
		te: "నో గో, EMD ఎక్కువ",
		kn: "ನೋ ಗೋ, EMD ಜಾಸ್ತಿ",
		en: "No-Go, the EMD is too high",
	},
	pending: {
		hi: "Mere paas kya pending hai?",
		te: "నా దగ్గర ఏమి పెండింగ్ ఉంది?",
		kn: "ನನ್ನ ಹತ್ತಿರ ಏನು ಬಾಕಿ ಇದೆ?",
		en: "What is pending for me?",
	},
	approve: {
		hi: "Pehla approve karo",
		te: "మొదటిది ఆమోదించు",
		kn: "ಮೊದಲನೆಯದನ್ನು ಅನುಮೋದಿಸಿ",
		en: "Approve the first",
	},
	reject: { hi: "Reject karo", te: "తిరస్కరించు", kn: "ತಿರಸ್ಕರಿಸಿ", en: "Reject it" },
	submitted: {
		hi: "TGTS wala tender submit ho gaya",
		te: "TGTS టెండర్ submit అయింది",
		kn: "TGTS ಟೆಂಡರ್ submit ಆಯಿತು",
		en: "The TGTS tender is submitted",
	},
	won: {
		hi: "GHMC wala mil gaya, 42 lakh",
		te: "GHMC టెండర్ వచ్చింది, 42 లక్షలు",
		kn: "GHMC ಟೆಂಡರ್ ಸಿಕ್ಕಿತು, 42 ಲಕ್ಷ",
		en: "We won the GHMC one, 42 lakh",
	},
	lost: {
		hi: "Haar gaye, doosre number par aaye",
		te: "ఓడిపోయాం, రెండో స్థానం",
		kn: "ಸೋತೆವು, ಎರಡನೇ ಸ್ಥಾನ",
		en: "We lost, we came second",
	},
	status: {
		hi: "Kaun se bid chal rahe hain?",
		te: "నడుస్తున్న బిడ్లు ఏవి?",
		kn: "ನಡೆಯುತ್ತಿರುವ ಬಿಡ್‌ಗಳು ಯಾವುವು?",
		en: "Which bids are running?",
	},
	deadlines: {
		hi: "Is hafte kaun si deadline hai?",
		te: "ఈ వారం గడువులు ఏవి?",
		kn: "ಈ ವಾರದ ಗಡುವುಗಳು ಯಾವುವು?",
		en: "Which deadlines are this week?",
	},
	emd: {
		hi: "Kaun se EMD wapas aane hain?",
		te: "ఏ EMDలు తిరిగి రావాలి?",
		kn: "ಯಾವ EMDಗಳು ವಾಪಸ್ ಬರಬೇಕು?",
		en: "Which EMDs are due back?",
	},
	agent: {
		hi: "Is tender par kaam shuru karo",
		te: "ఈ టెండర్‌పై పని మొదలుపెట్టు",
		kn: "ಈ ಟೆಂಡರ್ ಮೇಲೆ ಕೆಲಸ ಶುರು ಮಾಡಿ",
		en: "Start work on this tender",
	},
	help: {
		hi: "Kya bol sakte hain?",
		te: "సహాయం",
		kn: "ಸಹಾಯ",
		en: "What can I say?",
	},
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
