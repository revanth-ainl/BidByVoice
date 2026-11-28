// First step of understanding: one clean form of what was heard (F2).
// Speech engines write Hindi in Devanagari, often spelling English words in Devanagari too ("टेंडर",
// "ईएमडी"); Telugu and Kannada speech mix English words in their own script. Those loan words are mapped
// to one Latin form, digits in any script become 0-9, and punctuation goes. Hindi, Telugu and Kannada words
// otherwise stay in their own script; the phrase tables list them in both scripts. Kannada adds case endings
// to loan words ("ಟೆಂಡರ್‌ಗಳನ್ನು", "EMDಗಳು"): the ending is split off, so the loan word is found.

const DEVANAGARI_DIGITS = "०१२३४५६७८९";
const TELUGU_DIGITS = "౦౧౨౩౪౫౬౭౮౯";
const KANNADA_DIGITS = "೦೧೨೩೪೫೬೭೮೯";

/** English words as speech engines spell them in Devanagari, Telugu or Kannada script → one Latin form. */
const LOAN_WORDS: Record<string, string> = {
	// Devanagari
	टेंडर: "tender",
	टेंडर्स: "tenders",
	टेण्डर: "tender",
	ईएमडी: "emd",
	सीसीटीवी: "cctv",
	जीएचएमसी: "ghmc",
	टीजीटीएस: "tgts",
	एपीटीएस: "apts",
	सीपीपीपी: "cppp",
	जेम: "gem",
	जीईएम: "gem",
	बिड: "bid",
	बिड्स: "bids",
	वैल्यू: "value",
	लास्ट: "last",
	डेट: "date",
	डेडलाइन: "deadline",
	पोर्टल: "portal",
	प्रोफाइल: "profile",
	प्रोफ़ाइल: "profile",
	फिल्टर: "filter",
	फ़िल्टर: "filter",
	मैच: "match",
	मैच्ड: "matched",
	रिलेटेड: "related",
	लिस्ट: "list",
	अपडेट: "update",
	डिटेल: "detail",
	डिटेल्स: "details",
	सर्च: "search",
	डेमो: "demo",
	रीसेट: "reset",
	अनडू: "undo",
	ओके: "ok",
	नेटवर्किंग: "networking",
	नेटवर्क: "network",
	वाईफाई: "wifi",
	"वाई-फाई": "wifi",
	फायरवॉल: "firewall",
	फ़ायरवॉल: "firewall",
	सर्वर: "server",
	सोलर: "solar",
	यूपीएस: "ups",
	कैमरा: "camera",
	कैमरे: "cameras",
	हार्डवेयर: "hardware",
	कंप्यूटर: "computer",
	सिविल: "civil",
	कैटरिंग: "catering",
	बायोमेट्रिक: "biometric",
	फर्नीचर: "furniture",
	नंबर: "number",
	परसेंट: "percent",
	सबमिट: "submit",
	एलिजिबल: "eligible",
	एलिजिबिलिटी: "eligibility",
	अप्रूवल: "approval",
	रिजेक्ट: "reject",
	डेडलाइन्स: "deadlines",
	मार्जिन: "margin",
	// Telugu
	టెండర్: "tender",
	టెండర్లు: "tenders",
	టెండర్ల: "tenders",
	ఈఎండీ: "emd",
	సీసీటీవీ: "cctv",
	జీహెచ్ఎంసీ: "ghmc",
	టీజీటీఎస్: "tgts",
	ఏపీటీఎస్: "apts",
	జెమ్: "gem",
	బిడ్: "bid",
	వాల్యూ: "value",
	లాస్ట్: "last",
	డేట్: "date",
	పోర్టల్: "portal",
	ప్రొఫైల్: "profile",
	ఫిల్టర్: "filter",
	మ్యాచ్: "match",
	లిస్ట్: "list",
	అప్డేట్: "update",
	అప్‌డేట్: "update",
	సెర్చ్: "search",
	డెమో: "demo",
	రీసెట్: "reset",
	ఓకే: "ok",
	నెట్‌వర్కింగ్: "networking",
	నెట్వర్కింగ్: "networking",
	నెట్‌వర్క్: "network",
	వైఫై: "wifi",
	ఫైర్‌వాల్: "firewall",
	సర్వర్: "server",
	సోలార్: "solar",
	కెమెరా: "camera",
	కెమెరాలు: "cameras",
	హార్డ్‌వేర్: "hardware",
	కంప్యూటర్: "computer",
	సివిల్: "civil",
	కేటరింగ్: "catering",
	నంబర్: "number",
	సబ్మిట్: "submit",
	ఎలిజిబుల్: "eligible",
	అప్రూవ్: "approve",
	రిజెక్ట్: "reject",
	మార్జిన్: "margin",
	డెడ్‌లైన్: "deadline",
	// Kannada
	ಟೆಂಡರ್: "tender",
	ಟೆಂಡರ್ಸ್: "tenders",
	ಟೆಂಡರ್ಗಳು: "tenders",
	ಇಎಂಡಿ: "emd",
	ಈಎಂಡಿ: "emd",
	ಇಎಮ್ಡಿ: "emd",
	ಸಿಸಿಟಿವಿ: "cctv",
	ಜಿಎಚ್ಎಂಸಿ: "ghmc",
	ಜಿಹೆಚ್ಎಂಸಿ: "ghmc",
	ಟಿಜಿಟಿಎಸ್: "tgts",
	ಎಪಿಟಿಎಸ್: "apts",
	ಸಿಪಿಪಿಪಿ: "cppp",
	ಜೆಮ್: "gem",
	ಬಿಡ್: "bid",
	ಬಿಡ್ಸ್: "bids",
	ವ್ಯಾಲ್ಯೂ: "value",
	ಲಾಸ್ಟ್: "last",
	ಡೇಟ್: "date",
	ಡೆಡ್ಲೈನ್: "deadline",
	ಪೋರ್ಟಲ್: "portal",
	ಪ್ರೊಫೈಲ್: "profile",
	ಪ್ರೊಫೈಲ: "profile",
	ಫಿಲ್ಟರ್: "filter",
	ಮ್ಯಾಚ್: "match",
	ಮ್ಯಾಚ್ಡ್: "matched",
	ಲಿಸ್ಟ್: "list",
	ಅಪ್ಡೇಟ್: "update",
	ಡೀಟೇಲ್ಸ್: "details",
	ಸರ್ಚ್: "search",
	ಡೆಮೊ: "demo",
	ಡೆಮೋ: "demo",
	ರೀಸೆಟ್: "reset",
	ಓಕೆ: "ok",
	ಗೋ: "go",
	ನೋ: "no",
	ನೋಗೋ: "nogo",
	ನೆಟ್ವರ್ಕಿಂಗ್: "networking",
	ನೆಟ್ವರ್ಕ್: "network",
	ವೈಫೈ: "wifi",
	ಫೈರ್ವಾಲ್: "firewall",
	ಸರ್ವರ್: "server",
	ಸೋಲಾರ್: "solar",
	ಯುಪಿಎಸ್: "ups",
	ಕ್ಯಾಮೆರಾ: "camera",
	ಕ್ಯಾಮರಾ: "camera",
	ಹಾರ್ಡ್ವೇರ್: "hardware",
	ಕಂಪ್ಯೂಟರ್: "computer",
	ಸಿವಿಲ್: "civil",
	ಕೇಟರಿಂಗ್: "catering",
	ಬಯೋಮೆಟ್ರಿಕ್: "biometric",
	ಫರ್ನಿಚರ್: "furniture",
	ನಂಬರ್: "number",
	ಪರ್ಸೆಂಟ್: "percent",
	ಸಬ್ಮಿಟ್: "submit",
	ಎಲಿಜಿಬಲ್: "eligible",
	ಅಪ್ರೂವ್: "approve",
	ಅಪ್ರೂವಲ್: "approval",
	ಪೆಂಡಿಂಗ್: "pending",
	ರಿಜೆಕ್ಟ್: "reject",
	ಮಾರ್ಜಿನ್: "margin",
};

/** Latin spellings that speech engines and people vary: one form each. */
const LATIN_VARIANTS: Record<string, string> = {
	"wi-fi": "wifi",
	"wi fi": "wifi",
	"c c t v": "cctv",
	"e m d": "emd",
	"g e m": "gem",
	"g h m c": "ghmc",
	"t g t s": "tgts",
	"a p t s": "apts",
	"c p p p": "cppp",
	lakhs: "lakh",
	lac: "lakh",
	lacs: "lakh",
	crores: "crore",
	cr: "crore",
	karod: "crore",
	karor: "crore",
	hajar: "hazaar",
	hazar: "hazaar",
	hazaar: "hazaar",
	hazzar: "hazaar",
	nahin: "nahi",
	nai: "nahi",
	haa: "haan",
	han: "haan",
	tendor: "tender",
	tendors: "tenders",
};

function mapDigits(text: string): string {
	let out = "";
	for (const ch of text) {
		const d = DEVANAGARI_DIGITS.indexOf(ch);
		const t = TELUGU_DIGITS.indexOf(ch);
		const k = KANNADA_DIGITS.indexOf(ch);
		out += d >= 0 ? String(d) : t >= 0 ? String(t) : k >= 0 ? String(k) : ch;
	}
	return out;
}

const KANNADA = /[\u0C80-\u0CFF]/;

/** Kannada loan words, longest first, for splitting off case endings. */
const KANNADA_LOANS = Object.keys(LOAN_WORDS)
	.filter((k) => KANNADA.test(k) && k.length >= 3)
	.sort((a, z) => z.length - a.length);

/** "ಟೆಂಡರ್ಗಳನ್ನು" → "tender ಗಳನ್ನು": a Kannada loan word with a case ending, the ending kept apart. */
function splitKannadaLoan(word: string): string | null {
	if (!KANNADA.test(word)) return null;
	const stem = KANNADA_LOANS.find(
		(k) =>
			word.startsWith(k) && KANNADA.test(word.slice(k.length, k.length + 1)),
	);
	return stem ? `${LOAN_WORDS[stem]} ${word.slice(stem.length)}` : null;
}

/** Lower case, digits 0-9, no punctuation (except a decimal point and %), loan words in Latin. */
export function normalize(raw: string): string {
	let text = mapDigits(raw.normalize("NFC").toLowerCase())
		// Kannada writes a zero-width non-joiner inside words ("ಟೆಂಡರ್‌ಗಳು"): one word, without it.
		.replace(/([\u0C80-\u0CFF])[\u200C\u200D](?=[\u0C80-\u0CFF])/gu, "$1")
		// "EMDಗಳು", "50ಲಕ್ಷ": a Latin word or number with a Kannada ending → two words.
		.replace(/([a-z0-9])(?=[\u0C80-\u0CFF])/g, "$1 ");
	// Keep letters of any script, combining marks, digits, decimal points, % and spaces.
	text = text
		.replace(/[^\p{L}\p{M}\p{N}.%\s-]/gu, " ")
		.replace(/(\d),(\d)/g, "$1$2")
		.replace(/(?<!\d)\.|\.(?!\d)/g, " ")
		.replace(/\s+/g, " ")
		.trim();
	for (const [from, to] of Object.entries(LATIN_VARIANTS)) {
		if (from.includes(" ") || from.includes("-"))
			text = ` ${text} `.replaceAll(` ${from} `, ` ${to} `).trim();
	}
	const words = text.split(" ").map((w) => {
		const bare = w.replace(/^-+|-+$/g, "");
		return (
			LOAN_WORDS[bare] ?? LATIN_VARIANTS[bare] ?? splitKannadaLoan(bare) ?? bare
		);
	});
	return words.join(" ").replace(/\s+/g, " ").trim();
}

/** True if any phrase occurs as whole words in the normalised text. */
export function hasAny(text: string, phrases: readonly string[]): boolean {
	const padded = ` ${text} `;
	return phrases.some(
		(p) => padded.includes(` ${p} `) || startsWord(padded, p),
	);
}

/** Indic words take suffixes ("टेंडरों", "లక్షలు", "ಲಕ್ಷಕ್ಕಿಂತ"): a phrase may also start a longer word. */
function startsWord(padded: string, phrase: string): boolean {
	if (!/[ऀ-ॿఀ-౿ಀ-೿]$/.test(phrase)) return false;
	return padded.includes(` ${phrase}`);
}

/** The first phrase found, or null. */
export function firstOf(
	text: string,
	phrases: readonly string[],
): string | null {
	for (const p of phrases) if (hasAny(text, [p])) return p;
	return null;
}
