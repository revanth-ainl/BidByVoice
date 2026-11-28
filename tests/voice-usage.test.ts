// Usage and the spending limit (BBV-70): what a paid provider was used for, the estimate from its list price,
// and leaving it out once the limit is reached.
import { describe, expect, it } from "vitest";
import {
	getVoiceSettings,
	isSkipped,
	recordLive,
	recordUsage,
	resetUsage,
	setSoftLimit,
	spend,
} from "@/speech/settings";

describe("usage and the spending limit (BBV-70)", () => {
	it("estimates spend from seconds listened, characters spoken and Live minutes", () => {
		resetUsage();
		recordUsage("sarvam", 120, 2000); // 2 min at ₹0.5 + 2k chars at ₹1.5
		expect(spend("sarvam")).toBeCloseTo(1 + 3, 5);
		recordLive("openai", 600); // 10 min Live at $0.06
		expect(spend("openai")).toBeCloseTo(0.6, 5);
		recordUsage("browser", 600, 9999);
		expect(getVoiceSettings().usage.browser).toBeUndefined();
	});

	it("a provider over its limit is left out and Talk says so", () => {
		resetUsage();
		setSoftLimit("google", 0.01);
		expect(isSkipped("google", "speak", "hi")).toBe(false);
		recordUsage("google", 0, 1000); // $0.016 ≥ $0.01
		expect(isSkipped("google", "speak", "hi")).toBe(true);
		expect(getVoiceSettings().notice).toMatch(
			/Google Cloud reached its spending limit/,
		);
		setSoftLimit("google", null);
		expect(isSkipped("google", "speak", "hi")).toBe(false);
	});
});
