// Two languages at once: which one a sentence is in, and the rules for choosing (one or two, never none).
import { describe, expect, it } from "vitest";
import type { Language } from "@/domain/types";
import { cleanChoice, detectLanguage, listenLanguage } from "@/language/detect";
import { SAMPLES, type SampleKey } from "@/language/samples";

const keys = Object.keys(SAMPLES) as SampleKey[];

describe("which language a sentence is in", () => {
	const pairs: Array<[Language, Language]> = [
		["hi", "en"],
		["te", "en"],
		["kn", "en"],
	];
	for (const [indian, en] of pairs) {
		it(`${indian} + ${en}: every sample is answered in its own language`, () => {
			for (const k of keys) {
				expect(
					detectLanguage(SAMPLES[k][indian], [indian, en]),
					SAMPLES[k][indian],
				).toBe(indian);
				expect(detectLanguage(SAMPLES[k].en, [indian, en]), SAMPLES[k].en).toBe(
					"en",
				);
			}
		});
	}

	it("two Indian languages are told apart by their script", () => {
		for (const k of keys) {
			expect(detectLanguage(SAMPLES[k].te, ["te", "kn"])).toBe("te");
			expect(detectLanguage(SAMPLES[k].kn, ["te", "kn"])).toBe("kn");
		}
	});

	it("with one language, every sentence is in that language", () => {
		expect(detectLanguage("Keep this one", ["te"])).toBe("te");
		expect(detectLanguage("Naye tender batao", ["en"])).toBe("en");
	});
});

describe("choosing languages", () => {
	it("keeps one or two, in a fixed order, never none", () => {
		expect(cleanChoice(["en", "te"])).toEqual(["te", "en"]);
		expect(cleanChoice(["en", "te", "kn"])).toHaveLength(2);
		expect(cleanChoice([])).toEqual(["en"]);
	});

	it("listens in the Indian language chosen, else English", () => {
		expect(listenLanguage(["kn", "en"])).toBe("kn");
		expect(listenLanguage(["en"])).toBe("en");
	});
});
