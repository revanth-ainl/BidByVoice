// C11 and C4: scores, bands and eligibility on the sample data.
import { describe, expect, it } from "vitest";
import { eligibility } from "@/domain/eligibility";
import {
	applyFilter,
	DEFAULT_FILTER,
	NATURAL_ORDER,
	STATUS_ORDER,
	type TenderFilter,
} from "@/domain/filters";
import {
	SAMPLE_CREDENTIALS,
	SAMPLE_PROFILE,
	sampleRequests,
	sampleTenders,
} from "@/domain/sample";
import { bandOf, scoreAll } from "@/domain/scoring";
import { stageOf, todayFigures } from "@/domain/today";
import type { ScoredTender } from "@/domain/types";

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

describe("today's figures (overview and sidebar counts)", () => {
	const scored = scoreAll(sampleTenders(), SAMPLE_PROFILE);
	const f = todayFigures(scored, sampleRequests());

	it("counts new matches, waiting approvals and running bids", () => {
		expect(f.newMatches).toBe(
			scored.filter((t) => t.status === "new" && t.band === "matched").length,
		);
		expect(f.waiting).toBe(3);
		expect(f.running).toBeGreaterThan(0);
	});

	it("counts EMDs due back with the same rule as the spoken answer", () => {
		const due = scored.filter(
			(t) =>
				t.status === "kept" &&
				t.bid?.emd_paid &&
				!t.bid.emd_returned &&
				(t.bid.result === "lost" || t.bid.result === "cancelled"),
		);
		expect(f.emdDue.count).toBe(due.length);
		expect(f.emdDue.amount).toBe(due.reduce((n, t) => n + t.emd, 0));
	});

	it("places every open tender in one pipeline stage, from matched to won", () => {
		const total = Object.values(f.pipeline).reduce((a, b) => a + b, 0);
		expect(total).toBe(scored.filter((t) => stageOf(t) !== null).length);
		expect(f.pipeline.matched).toBe(
			scored.filter(
				(t) =>
					(t.status === "new" || t.status === "seen") && t.band === "matched",
			).length,
		);
		expect(
			f.pipeline.kept + f.pipeline.go + f.pipeline.submitted,
		).toBeGreaterThan(0);
		const notForUs = scored.find((t) => t.status === "not_for_us");
		if (notForUs) expect(stageOf(notForUs)).toBeNull();
		expect(f.valueInPlay).toBeGreaterThan(0);
	});

	it("lists what closes within 3 days, soonest first, never a closed one", () => {
		expect(f.closingSoon.length).toBeGreaterThan(0);
		for (const t of f.closingSoon) {
			expect(t.days_to_close).toBeGreaterThanOrEqual(0);
			expect(t.days_to_close).toBeLessThanOrEqual(3);
		}
		const days = f.closingSoon.map((t) => t.days_to_close);
		expect(days).toEqual([...days].sort((a, b) => a - b));
	});
});

describe("sorting the list by a column (Tenders headers)", () => {
	const scored = scoreAll(sampleTenders(), SAMPLE_PROFILE);
	const list = (f: Partial<TenderFilter>) =>
		applyFilter(scored, { ...DEFAULT_FILTER, view: "all", ...f });
	const open = (l: ScoredTender[]) => l.filter((t) => t.days_to_close >= 0);

	it("sorts by EMD both ways, closed tenders always last", () => {
		const desc = list({ sort: "emd" });
		const emds = open(desc).map((t) => t.emd);
		expect(emds).toEqual([...emds].sort((a, b) => b - a));
		const asc = open(list({ sort: "emd", order: "asc" })).map((t) => t.emd);
		expect(asc).toEqual([...emds].sort((a, b) => a - b));
		const firstClosed = desc.findIndex((t) => t.days_to_close < 0);
		if (firstClosed >= 0)
			expect(desc.slice(firstClosed).every((t) => t.days_to_close < 0)).toBe(
				true,
			);
	});

	it("sorts kept tenders by the stage of their bid, earliest first", () => {
		const kept = list({ view: "kept", sort: "status" }).filter(
			(t) => t.days_to_close >= 0,
		);
		const stages = kept
			.filter((t) => t.bid)
			.map((t) => STATUS_ORDER.indexOf(t.bid?.bid_status ?? "draft"));
		expect(stages).toEqual([...stages].sort((a, b) => a - b));
	});

	it("a spoken sort uses its own direction, not a clicked one", () => {
		expect(NATURAL_ORDER.closing).toBe("asc");
		expect(NATURAL_ORDER.value).toBe("desc");
	});
});

describe("the sample data looks the same all day", () => {
	it("the tender due today is still open in the evening", () => {
		const evening = new Date("2026-11-28T13:30:00Z"); // 7 pm IST
		const today = scoreAll(sampleTenders(evening), SAMPLE_PROFILE, evening);
		expect(today.some((t) => t.days_to_close === 0)).toBe(true);
	});
});
