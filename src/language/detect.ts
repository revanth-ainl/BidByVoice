// Which of the user's one or two languages a sentence is in, so the answer comes back in the same one.
// The script decides first (Telugu, Kannada, Devanagari). Latin letters are Hindi when they carry Hindi
// words ("batao", "kya", "wala"), Telugu or Kannada when they carry theirs ("cheppu", "heli"), and
// English otherwise.
import type { Language } from "@/domain/types";

export const LANGUAGE_ORDER: Language[] = ["hi", "te", "kn", "en"];
export const MAX_LANGUAGES = 2;

/** The language to listen in: the Indian language chosen (its recogniser also takes English words), else English. */
export function listenLanguage(chosen: Language[]): Language {
	return chosen.find((l) => l !== "en") ?? "en";
}

/** One or two languages, in a fixed order, never empty. */
export function cleanChoice(chosen: Language[]): Language[] {
	const set = LANGUAGE_ORDER.filter((l) => chosen.includes(l)).slice(
		0,
		MAX_LANGUAGES,
	);
	return set.length ? set : ["en"];
}

const SCRIPT: Array<[RegExp, Language]> = [
	[/[ఀ-౿]/, "te"],
	[/[ಀ-೿]/, "kn"],
	[/[ऀ-ॿ]/, "hi"],
];

const LATIN_WORDS: Array<[Language, string[]]> = [
	[
		"hi",
		[
			"aaj",
			"aur",
			"batao",
			"bataiye",
			"bolo",
			"chahiye",
			"chal",
			"dhoondo",
			"haal",
			"haan",
			"hai",
			"hain",
			"hamare",
			"hatao",
			"hum",
			"isko",
			"kaam",
			"kar",
			"karo",
			"karte",
			"kaun",
			"kitni",
			"kitna",
			"kya",
			"kyun",
			"lao",
			"mat",
			"mein",
			"mere",
			"mil",
			"nahi",
			"naye",
			"paas",
			"rahe",
			"rakh",
			"sirf",
			"tak",
			"theek",
			"upar",
			"wala",
			"wale",
			"wali",
			"wapas",
			"aaye",
			"baare",
			"bahut",
			"doosra",
			"doosre",
			"gaya",
			"gaye",
			"haar",
			"hafte",
			"hamari",
			"liye",
			"pehla",
			"pehle",
			"sakte",
			"shuru",
			"teesra",
			"zyada",
		],
	],
	["te", ["avunu", "cheppu", "vaddu", "kavali", "ledu", "undi"]],
	["kn", ["houdu", "heli", "beda", "illa", "maadi", "ide"]],
];

export function detectLanguage(text: string, chosen: Language[]): Language {
	const choice = cleanChoice(chosen);
	const fallback = listenLanguage(choice);
	for (const [re, lang] of SCRIPT)
		if (re.test(text)) return choice.includes(lang) ? lang : fallback;
	const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
	for (const [lang, list] of LATIN_WORDS)
		if (choice.includes(lang) && words.some((w) => list.includes(w)))
			return lang;
	return choice.includes("en") ? "en" : fallback;
}
