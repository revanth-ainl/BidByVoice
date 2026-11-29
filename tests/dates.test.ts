// A day in a spoken sentence, and "what closes on that day?" in English, Telugu and Hindi (the deadline
// strip on Talk and Tenders asks these questions when a day is tapped).
import { beforeEach, describe, expect, it } from "vitest";
import { resetContext, respond } from "@/conversation/engine";
import { sampleTenders } from "@/domain/sample";
import { scoreAll } from "@/domain/scoring";
import { closingByDay } from "@/domain/today";
import { closingQuestion, daysUntil, findDay } from "@/language/dates";
import { normalize } from "@/language/normalize";
import { understand, vocabularyOf } from "@/language/understand";
import { getState, resetDemo, setLanguage } from "@/state/store";

// Sunday 29 November 2026, 10 am in India.
const NOW = new Date("2026-11-29T10:00:00+05:30");
const day = (text: string) => findDay(normalize(text));
const until = (text: string) => {
	const d = day(text);
	return d ? daysUntil(d, NOW) : null;
};

describe("finding the day in a sentence", () => {
	it.each([
		["Aaj kaun se tender band ho rahe hain?", 0],
		["Kal kaun se tender band ho rahe hain?", 1],
		["parson kya band ho raha hai", 2],
		["Which tenders close tomorrow?", 1],
		["Which tenders close on 3 December?", 4],
		["3 December ko kaun se tender band ho rahe hain?", 4],
		["teen december ko kya band hai", 4],
		["3 दिसंबर को कौन से टेंडर बंद हो रहे हैं", 4],
		["डिसेंबर 3న ఏ టెండర్లు ముగుస్తాయి?", 4],
		["డిసెంబర్ 3న ఏ టెండర్లు ముగుస్తాయి?", 4],
		["రేపు ఏ టెండర్లు ముగుస్తాయి?", 1],
		["ఈ రోజు ఏ టెండర్లు ముగుస్తాయి?", 0],
		["शुक्रवार को कौन से टेंडर बंद होंगे", 5],
		["Which tenders close on Friday?", 5],
		["sunday ko kya band hai", 0],
		["5 tarikh ko kya band ho raha hai", 6],
		["5 January ko kya band hoga", 37],
	])("%s → %i days from today", (text, days) => {
		expect(until(text)).toBe(days);
	});

	it("a date just gone is in the past, not next year", () => {
		expect(until("28 November ko kya band hua")).toBe(-1);
	});

	it("no day, no date", () => {
		expect(day("Naye tender batao")).toBeNull();
		expect(day("may be later")).toBeNull();
	});
});

describe("understanding “what closes on that day?”", () => {
	const vocab = vocabularyOf(sampleTenders(NOW));
	const intent = (text: string) => understand(text, vocab).intent;

	it("every question the strip asks, in every language, means that day", () => {
		for (const lang of ["en", "te", "hi"] as const)
			for (let d = 0; d < 14; d++) {
				const q = closingQuestion(d, lang, NOW);
				const i = intent(q);
				expect(i.type, q).toBe("closing_on");
				if (i.type === "closing_on") expect(daysUntil(i.day, NOW), q).toBe(d);
			}
	});

	it("keeps “aaj band hone wale” as a filter, and the week's deadlines as before", () => {
		expect(intent("aaj band hone wale dikhao").type).toBe("filter");
		expect(intent("Is hafte kaun si deadline hai?").type).toBe(
			"status_deadlines",
		);
		expect(intent("Aaj ka bid haal batao").type).toBe("briefing");
	});
});

describe("answering “what closes on that day?”", () => {
	beforeEach(() => {
		resetDemo();
		resetContext();
		setLanguage("hi");
	});

	const ask = (text: string) => respond(text, 1, "tapped");

	it("lists the open tenders closing that day, numbered for “pehla wala”", () => {
		const scored = scoreAll(getState().tenders, getState().profile);
		const busy = closingByDay(scored).find((d) => d.tenders.length > 0);
		expect(busy).toBeDefined();
		if (!busy) return;
		const r = ask(closingQuestion(busy.days, "hi"));
		expect(r.intent.type).toBe("closing_on");
		expect(r.reply.tenders).toEqual(busy.tenders.slice(0, 6).map((t) => t.id));
		expect(r.reply.text).toMatch(/बंद/);
		expect(r.reply.numberFrom).toBe(1);
	});

	it("on a quiet day says so, and names the next closing", () => {
		const scored = scoreAll(getState().tenders, getState().profile);
		const quiet = closingByDay(scored).find(
			(d, i, all) =>
				d.tenders.length === 0 &&
				all.slice(i + 1).some((x) => x.tenders.length),
		);
		expect(quiet).toBeDefined();
		if (!quiet) return;
		setLanguage("en");
		const r = ask(closingQuestion(quiet.days, "en"));
		expect(r.reply.text).toMatch(/no tender closes\. The next:/);
		expect(r.reply.tenders).toHaveLength(1);
	});

	it("answers in Telugu when asked in Telugu", () => {
		setLanguage("te");
		const r = ask(closingQuestion(1, "te"));
		expect(r.reply.text).toMatch(/రేపు/);
	});

	it("a day already gone is said plainly", () => {
		const r = ask("28 November ko kya band hua");
		expect(r.reply.text).toMatch(/निकल चुका|passed/);
	});
});
