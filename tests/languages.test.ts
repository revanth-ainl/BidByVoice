// One language at a time (picked from a plain list): the rules for the choice, and that a sentence is
// answered in the chosen language.
import { describe, expect, it } from "vitest";
import { LANGUAGE_LABEL, OFFERED_LANGUAGES } from "@/domain/types";
import { cleanChoice, detectLanguage, listenLanguage } from "@/language/detect";
import { SAMPLES, type SampleKey } from "@/language/samples";

const keys = Object.keys(SAMPLES) as SampleKey[];

describe("choosing a language", () => {
	it("offers English, Telugu and Hindi, each on its own; Kannada is not offered", () => {
		expect(OFFERED_LANGUAGES).toEqual(["en", "te", "hi"]);
		expect(LANGUAGE_LABEL.hi).toBe("हिंदी");
	});

	it("keeps exactly one offered language, never none", () => {
		expect(cleanChoice(["te"])).toEqual(["te"]);
		// An older saved pair keeps its first offered language.
		expect(cleanChoice(["hi", "en"])).toEqual(["hi"]);
		expect(cleanChoice(["kn", "en"])).toEqual(["en"]);
		expect(cleanChoice(["kn"])).toEqual(["hi"]);
		expect(cleanChoice([])).toEqual(["hi"]);
	});

	it("listens in the chosen language", () => {
		expect(listenLanguage(["te"])).toBe("te");
		expect(listenLanguage(["en"])).toBe("en");
	});
});

describe("answering in the chosen language", () => {
	for (const lang of OFFERED_LANGUAGES)
		it(`${lang}: every sample is answered in ${lang}`, () => {
			for (const k of keys)
				expect(detectLanguage(SAMPLES[k][lang], [lang]), SAMPLES[k][lang]).toBe(
					lang,
				);
		});
});
