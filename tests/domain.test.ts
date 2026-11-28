// C11 and C4: scores, bands and eligibility on the sample data.
import { describe, expect, it } from "vitest";
import { eligibility } from "@/domain/eligibility";
import {
	SAMPLE_CREDENTIALS,
	SAMPLE_PROFILE,
	sampleTenders,
} from "@/domain/sample";
import { bandOf, scoreAll } from "@/domain/scoring";

const tenders = sampleTenders();
const byId = (id: string) => {
	const t = tenders.find((x) => x.id === id);
	if (!t) throw new Error(id);
	return t;
};

describe("scoring and bands (C11)", () => {
	const scored = scoreAll(tenders, SAMPLE_PROFILE);
	const get = (id: string) => scored.find((t) => t.id === id);

	it("bands by the thresholds", () => {
		expect(bandOf(70, { matched: 70, related: 40 })).toBe("matched");
		expect(bandOf(69, { matched: 70, related: 40 })).toBe("related");
		expect(bandOf(39, { matched: 70, related: 40 })).toBe("low");
	});
	it("a CCTV tender in Telangana within range is Matched", () => {
		expect(get("t05")?.band).toBe("matched");
	});
	it("a tender outside our states is at most Related", () => {
		expect(get("t10")?.band).toBe("related");
	});
	it("a tender with work we don't do is Low", () => {
		expect(get("t13")?.band).toBe("low");
	});
	it("held-back tenders are not found until search now", () => {
		expect(get("t16")).toBeUndefined();
	});
	it("changing a threshold re-bands tenders", () => {
		const strict = scoreAll(tenders, {
			...SAMPLE_PROFILE,
			thresholds: { matched: 96, related: 40 },
		});
		expect(strict.find((t) => t.id === "t05")?.band).toBe("related");
	});
});

describe("eligibility (C4)", () => {
	it("a tender with every criterion met is eligible", () => {
		expect(eligibility(byId("t05"), SAMPLE_CREDENTIALS).eligible).toBe(true);
	});
	it("a large CCTV tender names the experience gap", () => {
		const e = eligibility(byId("t01"), SAMPLE_CREDENTIALS);
		expect(e.eligible).toBe(false);
		expect(e.gaps.map((g) => g.key)).toEqual(["experience"]);
	});
	it("an Andhra Pradesh state-portal tender needs a service centre there", () => {
		const e = eligibility(byId("t03"), SAMPLE_CREDENTIALS);
		expect(e.gaps.map((g) => g.key)).toContain("office");
	});
});
