// F3: amounts in Indian units, in four languages and their scripts.
import { describe, expect, it } from "vitest";
import { normalize } from "@/language/normalize";
import { findAmounts } from "@/language/numbers";

const first = (text: string) => findAmounts(normalize(text))[0]?.value ?? null;

describe("Indian amounts (F3)", () => {
	it.each([
		["42 lakh", 42_00_000],
		["dedh crore", 1_50_00_000],
		["4 lakh 20 hazaar", 4_20_000],
		["saade teen lakh", 3_50_000],
		["1.5 crore", 1_50_00_000],
		["दो करोड़", 2_00_00_000],
		["पचास लाख", 50_00_000],
		["రెండు కోట్లు", 2_00_00_000],
		["50 లక్షల పైన", 50_00_000],
		["ಎರಡು ಕೋಟಿ", 2_00_00_000],
		["ಐವತ್ತು ಲಕ್ಷ", 50_00_000],
		["50 ಲಕ್ಷಕ್ಕಿಂತ ಮೇಲೆ", 50_00_000],
		["4 ಲಕ್ಷ 20 ಸಾವಿರ", 4_20_000],
		["ಒಂದೂವರೆ ಕೋಟಿ", 1_50_00_000],
		["೪೨ ಲಕ್ಷ", 42_00_000],
		["two crore", 2_00_00_000],
		["fifty lakh", 50_00_000],
	])("%s → %i", (text, value) => {
		expect(first(text)).toBe(value);
	});

	it("does not read the verb 'kar do' as the number two", () => {
		expect(first("isko kar do")).toBeNull();
	});

	it("does not count 'one' before an amount", () => {
		expect(first("we won the GHMC one, 42 lakh")).toBe(42_00_000);
	});

	it("ends an amount at a unit with a case ending", () => {
		const all = findAmounts(normalize("10 ಲಕ್ಷದಿಂದ 2 ಕೋಟಿವರೆಗೆ")).map((a) => a.value);
		expect(all).toEqual([10_00_000, 2_00_00_000]);
	});

	it("reads a range as two amounts", () => {
		const all = findAmounts(normalize("10 lakh se 2 crore tak")).map(
			(a) => a.value,
		);
		expect(all).toEqual([10_00_000, 2_00_00_000]);
	});
});
