// F15: how amounts and dates are spoken and written.
import { describe, expect, it } from "vitest";
import { daysLeftText, inr, inrShort } from "@/domain/format";
import { amount, daysLeft } from "@/language/say";

describe("spoken and written amounts (F15)", () => {
	it("speaks 28926880 as 2 crore 89 lakh and writes it in Indian grouping", () => {
		expect(amount(2_89_26_880, "en")).toBe("2 crore 89 lakh");
		expect(amount(2_89_26_880, "hi")).toBe("2 करोड़ 89 लाख");
		expect(inr(2_89_26_880)).toBe("₹2,89,26,880");
	});

	it("speaks lakh with thousands and uses the Telugu singular", () => {
		expect(amount(2_40_000, "en")).toBe("2 lakh 40 thousand");
		expect(amount(1_00_00_000, "te")).toBe("1 కోటి");
		expect(amount(57_000, "hi")).toBe("57 हज़ार");
	});

	it("speaks Kannada amounts and days in Kannada", () => {
		expect(amount(2_89_26_880, "kn")).toBe("2 ಕೋಟಿ 89 ಲಕ್ಷ");
		expect(amount(2_40_000, "kn")).toBe("2 ಲಕ್ಷ 40 ಸಾವಿರ");
		expect(daysLeft(1, "kn")).toBe("ನಾಳೆ ಮುಗಿಯುತ್ತದೆ");
		expect(daysLeft(5, "kn")).toBe("5 ದಿನ ಉಳಿದಿದೆ");
	});

	it("writes short amounts for tables", () => {
		expect(inrShort(1_85_00_000)).toBe("₹1.85 Cr");
		expect(inrShort(42_00_000)).toBe("₹42 L");
	});

	it("says tomorrow and the day after in words", () => {
		expect(daysLeft(1, "hi")).toBe("कल बंद");
		expect(daysLeft(2, "hi")).toBe("परसों बंद");
		expect(daysLeft(-1, "en")).toBe("already closed");
		expect(daysLeftText(0)).toBe("Closes today");
	});
});
