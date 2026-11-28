// Numbers and Indian amounts in speech (F3): "42 lakh", "dedh crore", "4 lakh 20 hazaar", "दो करोड़",
// "రెండు కోట్లు", "ಎರಡು ಕೋಟಿ", "two crore", "1.5 crore". Works on normalised text (see normalize.ts).

const WORD_NUMBERS: Record<string, number> = {
	// Hindi (Latin)
	ek: 1,
	do: 2,
	teen: 3,
	tin: 3,
	char: 4,
	chaar: 4,
	paanch: 5,
	panch: 5,
	chhe: 6,
	che: 6,
	chheh: 6,
	saat: 7,
	sat: 7,
	aath: 8,
	ath: 8,
	nau: 9,
	das: 10,
	gyarah: 11,
	barah: 12,
	baarah: 12,
	terah: 13,
	chaudah: 14,
	pandrah: 15,
	solah: 16,
	satrah: 17,
	atharah: 18,
	unnees: 19,
	bees: 20,
	pachchees: 25,
	pachees: 25,
	tees: 30,
	chalees: 40,
	chaalees: 40,
	pachaas: 50,
	pachas: 50,
	saath: 60,
	sattar: 70,
	pachattar: 75,
	assi: 80,
	nabbe: 90,
	sau: 100,
	// Hindi (Devanagari)
	एक: 1,
	दो: 2,
	तीन: 3,
	चार: 4,
	पांच: 5,
	पाँच: 5,
	छह: 6,
	छः: 6,
	सात: 7,
	आठ: 8,
	नौ: 9,
	दस: 10,
	ग्यारह: 11,
	बारह: 12,
	पंद्रह: 15,
	बीस: 20,
	पच्चीस: 25,
	तीस: 30,
	चालीस: 40,
	पचास: 50,
	साठ: 60,
	सत्तर: 70,
	पचहत्तर: 75,
	अस्सी: 80,
	नब्बे: 90,
	सौ: 100,
	// Telugu
	ఒకటి: 1,
	ఒక: 1,
	రెండు: 2,
	మూడు: 3,
	నాలుగు: 4,
	ఐదు: 5,
	అయిదు: 5,
	ఆరు: 6,
	ఏడు: 7,
	ఎనిమిది: 8,
	తొమ్మిది: 9,
	పది: 10,
	ఇరవై: 20,
	ముప్పై: 30,
	నలభై: 40,
	యాభై: 50,
	అరవై: 60,
	డెబ్బై: 70,
	ఎనభై: 80,
	తొంభై: 90,
	వంద: 100,
	// Kannada
	ಒಂದು: 1,
	ಎರಡು: 2,
	ಮೂರು: 3,
	ನಾಲ್ಕು: 4,
	ಐದು: 5,
	ಆರು: 6,
	ಏಳು: 7,
	ಎಂಟು: 8,
	ಒಂಬತ್ತು: 9,
	ಹತ್ತು: 10,
	ಹನ್ನೊಂದು: 11,
	ಹನ್ನೆರಡು: 12,
	ಹದಿನೈದು: 15,
	ಇಪ್ಪತ್ತು: 20,
	ಇಪ್ಪತ್ತೈದು: 25,
	ಮೂವತ್ತು: 30,
	ನಲವತ್ತು: 40,
	ನಲ್ವತ್ತು: 40,
	ಐವತ್ತು: 50,
	ಅರವತ್ತು: 60,
	ಎಪ್ಪತ್ತು: 70,
	ಎಪ್ಪತ್ತೈದು: 75,
	ಎಂಬತ್ತು: 80,
	ತೊಂಬತ್ತು: 90,
	ನೂರು: 100,
	ondu: 1,
	eradu: 2,
	mooru: 3,
	naalku: 4,
	aidu: 5,
	hattu: 10,
	ippattu: 20,
	aivattu: 50,
	nooru: 100,
	// English
	one: 1,
	two: 2,
	three: 3,
	four: 4,
	five: 5,
	six: 6,
	seven: 7,
	eight: 8,
	nine: 9,
	ten: 10,
	eleven: 11,
	twelve: 12,
	fifteen: 15,
	twenty: 20,
	thirty: 30,
	forty: 40,
	fifty: 50,
	sixty: 60,
	seventy: 70,
	eighty: 80,
	ninety: 90,
	hundred: 100,
	a: 1,
};

/** Fractions spoken as words: dedh = 1.5, dhai = 2.5, half. */
const WHOLE_FRACTIONS: Record<string, number> = {
	dedh: 1.5,
	derh: 1.5,
	डेढ़: 1.5,
	डेढ: 1.5,
	dhai: 2.5,
	dhaai: 2.5,
	ढाई: 2.5,
	half: 0.5,
	aadha: 0.5,
	आधा: 0.5,
	అర: 0.5,
	ఒకటిన్నర: 1.5,
	రెండున్నర: 2.5,
	ಅರ್ಧ: 0.5,
	ಒಂದೂವರೆ: 1.5,
	ಎರಡೂವರೆ: 2.5,
	ಮೂರೂವರೆ: 3.5,
};

/** Modifiers before a number: saade 3 = 3.5, sava 2 = 2.25, paune 2 = 1.75. */
const MODIFIERS: Record<string, (n: number) => number> = {
	saade: (n) => n + 0.5,
	sade: (n) => n + 0.5,
	साढ़े: (n) => n + 0.5,
	साढे: (n) => n + 0.5,
	sava: (n) => n + 0.25,
	sawa: (n) => n + 0.25,
	सवा: (n) => n + 0.25,
	paune: (n) => n - 0.25,
	पौने: (n) => n - 0.25,
};

const MULTIPLIERS: Array<{ words: string[]; value: number }> = [
	{
		words: ["crore", "करोड़", "करोड", "కోటి", "కోట్లు", "కోట్ల", "ಕೋಟಿ"],
		value: 1_00_00_000,
	},
	{ words: ["lakh", "लाख", "లక్ష", "లక్షలు", "లక్షల", "ಲಕ್ಷ"], value: 1_00_000 },
	{
		words: [
			"hazaar",
			"thousand",
			"हज़ार",
			"हजार",
			"వేలు",
			"వేల",
			"వెయ్యి",
			"ಸಾವಿರ",
			"k",
		],
		value: 1_000,
	},
];

function multiplierOf(word: string): number | null {
	for (const m of MULTIPLIERS) {
		if (m.words.includes(word)) return m.value;
		// Telugu, Kannada and Hindi suffixes: "లక్షలకు", "ಲಕ್ಷಕ್ಕಿಂತ", "ಕೋಟಿವರೆಗೆ", "करोड़ों".
		if (
			/[ऀ-ॿఀ-౿ಀ-೿]/.test(word) &&
			m.words.some((w) => /[ऀ-ॿఀ-౿ಀ-೿]/.test(w) && word.startsWith(w))
		)
			return m.value;
	}
	return null;
}

function numberOf(word: string): number | null {
	if (/^\d+(\.\d+)?$/.test(word)) return Number(word);
	if (word in WORD_NUMBERS) return WORD_NUMBERS[word];
	if (word in WHOLE_FRACTIONS) return WHOLE_FRACTIONS[word];
	return null;
}

export type AmountMatch = {
	/** Rupees. */
	value: number;
	/** Word positions in the normalised text, end exclusive. */
	start: number;
	end: number;
};

/**
 * Every amount with a unit (crore, lakh, thousand) in the text, in order. "4 lakh 20 hazaar" is one amount.
 * Bare numbers without a unit are not amounts (see `plainNumbers`).
 */
export function findAmounts(text: string): AmountMatch[] {
	const words = text.split(" ");
	const found: AmountMatch[] = [];
	let i = 0;
	while (i < words.length) {
		let total = 0;
		let start = -1;
		let j = i;
		let pending: number | null = null;
		let modifier: ((n: number) => number) | null = null;
		let usedUnit = false;
		while (j < words.length) {
			const w = words[j];
			if (w in MODIFIERS && pending === null) {
				modifier = MODIFIERS[w];
				if (start < 0) start = j;
				j++;
				continue;
			}
			const n = numberOf(w);
			if (n !== null && !(w === "a" && pending !== null)) {
				// "do" is also a Hindi verb ("kar do"): count it only right before a unit or another number.
				const next = words[j + 1];
				const isAmbiguous =
					w === "do" || w === "a" || w === "ek" || w === "sat";
				if (
					isAmbiguous &&
					!(next && (multiplierOf(next) !== null || numberOf(next) !== null))
				) {
					break;
				}
				// "the GHMC one, 42 lakh": "one" before digits is a pronoun, not a number.
				if (w === "one" && next && /^\d/.test(next)) {
					break;
				}
				if (start < 0) start = j;
				pending = (pending ?? 0) + n;
				j++;
				continue;
			}
			const mult = multiplierOf(w);
			if (mult !== null && pending !== null) {
				const base = modifier ? modifier(pending) : pending;
				total += base * mult;
				pending = null;
				modifier = null;
				usedUnit = true;
				j++;
				// A unit with a case ending closes the amount: "10 ಲಕ್ಷದಿಂದ 2 ಕೋಟಿವರೆಗೆ" is two amounts.
				if (!MULTIPLIERS.some((m) => m.words.includes(w))) break;
				continue;
			}
			break;
		}
		if (usedUnit) {
			found.push({ value: Math.round(total), start, end: j });
			i = j;
		} else {
			i = Math.max(i + 1, j);
		}
	}
	return found;
}

/** Bare numbers (digits or number words) not part of an amount, e.g. "3" in "3 din". */
export function plainNumbers(
	text: string,
): Array<{ value: number; index: number }> {
	const words = text.split(" ");
	const amounts = findAmounts(text);
	const inAmount = (k: number) =>
		amounts.some((a) => k >= a.start && k < a.end);
	const out: Array<{ value: number; index: number }> = [];
	words.forEach((w, k) => {
		if (inAmount(k)) return;
		if (w === "do" || w === "a" || w === "sat") return;
		const n = numberOf(w);
		if (n !== null) out.push({ value: n, index: k });
	});
	return out;
}
