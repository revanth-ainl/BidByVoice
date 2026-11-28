// F2, F4 and the intents: every sample sentence, in every language, means what it should.
import { describe, expect, it } from "vitest";
import { sampleTenders } from "@/domain/sample";
import { SAMPLES, type SampleKey } from "@/language/samples";
import { understand, vocabularyOf } from "@/language/understand";

const vocab = vocabularyOf(sampleTenders());
const intent = (text: string) => understand(text, vocab).intent;

const EXPECTED: Record<SampleKey, string> = {
	briefing: "briefing",
	list: "list",
	more: "more",
	why: "why",
	filter: "filter",
	detail: "detail",
	about: "detail",
	keep: "keep",
	yes: "yes",
	no: "no",
	not_for_us: "not_for_us",
	search: "search_now",
	undo: "undo",
	clear: "filter_clear",
	profile: "profile_read",
	profile_set: "profile_set",
	restore: "restore",
	eligible: "eligibility",
	go: "decision",
	nogo: "decision",
	pending: "approvals",
	approve: "approve",
	reject: "reject",
	submitted: "submitted",
	won: "won",
	lost: "lost",
	status: "status_running",
	deadlines: "status_deadlines",
	emd: "status_emd",
	agent: "start_agent",
	help: "help",
};

describe("sample sentences (F2)", () => {
	for (const [key, langs] of Object.entries(SAMPLES))
		for (const [lang, text] of Object.entries(langs))
			it(`${key} in ${lang}: "${text}"`, () => {
				expect(intent(text).type).toBe(EXPECTED[key as SampleKey]);
			});
});

describe("Hindi in Devanagari, with English words in Devanagari", () => {
	it.each([
		["आज का बिड हाल बताओ", "briefing"],
		["नए टेंडर बताओ", "list"],
		["जीएचएमसी वाले की ईएमडी कितनी है", "detail"],
		["क्या हम एलिजिबल हैं", "eligibility"],
		["हाँ", "yes"],
		["नहीं", "no"],
	])("%s → %s", (text, type) => {
		expect(intent(text).type).toBe(type);
	});
});

describe("tender references (F4)", () => {
	it("by position", () => {
		expect(intent("Doosra wala match kyun hai?")).toMatchObject({
			ref: { kind: "ordinal", n: 2 },
		});
	});
	it("by buyer name, in Latin and Devanagari", () => {
		expect(intent("GHMC wale ki EMD kitni hai?")).toMatchObject({
			ref: { kind: "buyer", name: "ghmc" },
		});
		expect(intent("जीएचएमसी वाले की ईएमडी कितनी है")).toMatchObject({
			ref: { kind: "buyer", name: "ghmc" },
		});
	});
	it("as this one", () => {
		expect(intent("Isko rakh lo")).toMatchObject({ ref: { kind: "this" } });
	});
	it("'is hafte' is a time, not 'this one'", () => {
		expect(intent("is hafte band hone wale")).toMatchObject({
			type: "filter",
			filter: { closes_within: 7 },
		});
	});
});

describe("details carried by a sentence", () => {
	it("a filter with value and time", () => {
		expect(
			intent("Sirf 50 lakh se upar wale, is hafte band hone wale"),
		).toMatchObject({
			type: "filter",
			filter: { value_min: 50_00_000, closes_within: 7 },
		});
	});
	it("a not-for-us reason", () => {
		expect(
			intent("Teesra wala hamare liye nahi, value bahut kam hai"),
		).toMatchObject({
			type: "not_for_us",
			reason: { code: "value_too_low" },
		});
	});
	it("a decision with its reason (F7)", () => {
		expect(intent("Is mein Go karo, margin achha hai")).toMatchObject({
			type: "decision",
			decision: "go",
			reason: "margin achha hai",
		});
		expect(intent("Go karo")).toMatchObject({ type: "decision", reason: null });
	});
	it("a result with value and with rank", () => {
		expect(intent("GHMC wala mil gaya, 42 lakh")).toMatchObject({
			type: "won",
			amount: 42_00_000,
		});
		expect(intent("Haar gaye, doosre number par aaye")).toMatchObject({
			type: "lost",
			rank: 2,
			ref: null,
		});
	});
	it("a profile with work, states and a range", () => {
		expect(
			intent(
				"Hum CCTV aur networking ka kaam karte hain, Telangana aur Andhra mein, 10 lakh se 2 crore tak",
			),
		).toMatchObject({
			type: "profile_set",
			change: {
				keywords_include: ["cctv", "networking"],
				states: ["Telangana", "Andhra Pradesh"],
				value_min: 10_00_000,
				value_max: 2_00_00_000,
			},
		});
	});
	it("asking it to submit is not a yes (F8)", () => {
		expect(intent("submit kar do").type).toBe("submit_request");
	});
});

describe("Kannada", () => {
	// Every Kannada sample carries the same details as the Hindi one; only a spoken reason keeps its own words.
	it("means exactly what the Hindi sample means", () => {
		const strip = (i: object) => ({ ...i, reason: undefined });
		for (const l of Object.values(SAMPLES))
			expect(strip(intent(l.kn))).toEqual(strip(intent(l.hi)));
	});

	it("reads a value and a closing filter", () => {
		expect(intent("50 ಲಕ್ಷಕ್ಕಿಂತ ಮೇಲೆ, ಈ ವಾರ ಮುಗಿಯುವವು ಮಾತ್ರ")).toEqual({
			type: "filter",
			filter: { value_min: 50_00_000, closes_within: 7 },
		});
	});

	it("reads the work and a value range for the profile", () => {
		expect(
			intent("ನಾವು CCTV, networking ಕೆಲಸ ಮಾಡುತ್ತೇವೆ, 10 ಲಕ್ಷದಿಂದ 2 ಕೋಟಿವರೆಗೆ"),
		).toEqual({
			type: "profile_set",
			change: {
				keywords_include: ["cctv", "networking"],
				value_min: 10_00_000,
				value_max: 2_00_00_000,
			},
		});
	});

	it("records a win with its amount and a loss with our rank", () => {
		expect(intent("GHMC ಟೆಂಡರ್ ಸಿಕ್ಕಿತು, 42 ಲಕ್ಷ")).toMatchObject({
			type: "won",
			ref: { kind: "buyer", name: "ghmc" },
			amount: 42_00_000,
		});
		expect(intent("ಸೋತೆವು, ಎರಡನೇ ಸ್ಥಾನ")).toMatchObject({
			type: "lost",
			rank: 2,
		});
	});

	it("takes the reason for setting a tender aside", () => {
		expect(intent("ಮೂರನೆಯದು ನಮಗೆ ಬೇಡ, ಮೌಲ್ಯ ಕಡಿಮೆ")).toEqual({
			type: "not_for_us",
			ref: { kind: "ordinal", n: 3 },
			reason: { code: "value_too_low", comment: null },
		});
	});

	it.each([
		["ಹೌದು", "yes"],
		["ಹೂಂ", "yes"],
		["ಸರಿ", "yes"],
		["ಬೇಡ", "no"],
		["ಇಲ್ಲ", "no"],
		["houdu", "yes"],
		["beda", "no"],
		["ನಿಲ್ಲಿಸಿ", "stop"],
		["ಮತ್ತೊಮ್ಮೆ ಹೇಳಿ", "repeat"],
	])("%s → %s", (text, type) => {
		expect(intent(text).type).toBe(type);
	});

	it("understands English words in Kannada script, with or without a joiner", () => {
		expect(intent("ಹೊಸ ಟೆಂಡರ್ಗಳನ್ನು ಹೇಳಿ").type).toBe("list");
		expect(intent("ಹೊಸ ಟೆಂಡರ್‌ಗಳನ್ನು ಹೇಳಿ").type).toBe("list");
		expect(intent("ಜಿಎಚ್ಎಂಸಿ ಟೆಂಡರ್ ಇಎಂಡಿ ಎಷ್ಟು")).toMatchObject({
			type: "detail",
			field: "emd",
			ref: { kind: "buyer", name: "ghmc" },
		});
		expect(intent("ನೋ ಗೋ")).toMatchObject({
			type: "decision",
			decision: "no_go",
		});
	});

	it("asking about one tender is a detail, not the list; the kept list is a view", () => {
		for (const text of [
			"ಎರಡನೆಯ ಟೆಂಡರ್ ಬಗ್ಗೆ ಹೇಳಿ",
			"doosre tender ke baare mein batao",
		])
			expect(intent(text)).toEqual({
				type: "detail",
				field: "all",
				ref: { kind: "ordinal", n: 2 },
			});
		expect(intent("ಇಟ್ಟುಕೊಂಡ ಟೆಂಡರ್‌ಗಳನ್ನು ತೋರಿಸಿ")).toEqual({
			type: "filter",
			filter: { view: "kept", bands: [] },
		});
	});

	it("reads Kannada digits", () => {
		expect(intent("೩ ದಿನದಲ್ಲಿ ಮುಗಿಯುವವು ಮಾತ್ರ")).toEqual({
			type: "filter",
			filter: { closes_within: 3 },
		});
	});
});

describe("a refusal is never taken as yes (F6)", () => {
	it("a no word in a short answer wins over a yes word", () => {
		for (const s of ["mat karo", "theek nahi", "haan nahi", "ಸರಿ ಇಲ್ಲ", "ಹೌದು ಬೇಡ"])
			expect(intent(s).type, s).toBe("no");
		for (const s of ["haan", "theek hai", "ಹೌದು", "ಸರಿ", "అవును"])
			expect(intent(s).type, s).toBe("yes");
	});
});
