// First step of understanding: one clean form of what was heard (F2).
// Speech engines write Hindi in Devanagari, often spelling English words in Devanagari too ("टेंडर",
// "ईएमडी"); Telugu speech mixes English words in Telugu script. Those loan words are mapped to one Latin
// form, digits in any script become 0-9, and punctuation goes. Hindi and Telugu words otherwise stay in
// their own script; the phrase tables list them in both scripts.

const DEVANAGARI_DIGITS = "०१२३४५६७८९";
const TELUGU_DIGITS = "౦౧౨౩౪౫౬౭౮౯";

/** English words as speech engines spell them in Devanagari or Telugu script → one Latin form. */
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
		out += d >= 0 ? String(d) : t >= 0 ? String(t) : ch;
	}
	return out;
}

/** Lower case, digits 0-9, no punctuation (except a decimal point and %), loan words in Latin. */
export function normalize(raw: string): string {
	let text = mapDigits(raw.normalize("NFC").toLowerCase());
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
		return LOAN_WORDS[bare] ?? LATIN_VARIANTS[bare] ?? bare;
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

/** Indic words take suffixes ("टेंडरों", "లక్షలు"): a phrase may also start a longer word. */
function startsWord(padded: string, phrase: string): boolean {
	if (!/[ऀ-ॿఀ-౿]$/.test(phrase)) return false;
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
