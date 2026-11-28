// Both acceptance flows as text: Module 1 (task 35) and the Round 2 core flow (task 2).
import { beforeEach, describe, expect, it } from "vitest";
import { resetContext, respond } from "@/conversation/engine";
import { getState, resetDemo, setLanguage } from "@/state/store";

const say = (text: string) => respond(text, 1, "tapped");
const tender = (id: string) => getState().tenders.find((t) => t.id === id);

beforeEach(() => {
	resetDemo();
	resetContext();
	setLanguage("hi");
});

describe("Module 1 core flow (task 35)", () => {
	it("runs end to end, saving only after a spoken yes", () => {
		const profile = say(
			"Hum CCTV aur networking ka kaam karte hain, Telangana aur Andhra mein, 10 lakh se 2 crore tak",
		);
		expect(profile.reply.confirm).toBe(true);
		say("haan");
		expect(getState().profile.keywords_include).toEqual(["cctv", "networking"]);

		expect(say("Aaj ka bid haal batao").intent.type).toBe("briefing");
		const list = say("Naye tender batao");
		expect(list.reply.tenders).toHaveLength(3);
		expect(say("Aur batao").reply.tenders.length).toBeGreaterThan(0);

		expect(say("Doosra wala match kyun hai?").intent.type).toBe("why");
		const filtered = say("Sirf 50 lakh se upar wale, is hafte band hone wale");
		expect(getState().filter.value_min).toBe(50_00_000);
		expect(filtered.reply.text).toMatch(/filter/);
		say("filter hatao");

		const which = say("GHMC wale ki EMD kitni hai?");
		expect(which.reply.text).toMatch(/कौन सा/);
		const emd = say("pehla");
		expect(emd.reply.text).toMatch(/EMD/);

		const keep = say("Isko rakh lo");
		expect(keep.reply.confirm).toBe(true);
		const kept = keep.reply.tenders[0];
		expect(tender(kept)?.status).not.toBe("kept");
		say("haan");
		expect(tender(kept)?.status).toBe("kept");

		say("Naye tender batao");
		const aside = say("Teesra wala hamare liye nahi, value bahut kam hai");
		const asideId = aside.reply.tenders[0];
		say("haan");
		expect(tender(asideId)).toMatchObject({
			status: "not_for_us",
			nfu_reason_code: "value_too_low",
		});

		const search = say("Naye tender dhoondo");
		expect(search.intent.type).toBe("search_now");
		expect(getState().tenders.filter((t) => t.held_back)).toHaveLength(0);

		const actions = getState().activity.map((a) => a.action);
		expect(actions.some((a) => a.startsWith("Kept in Our tenders"))).toBe(true);
		expect(actions.some((a) => a.startsWith("Set aside as not for us"))).toBe(
			true,
		);
	});

	it("saying no after a read-back saves nothing (F6)", () => {
		say("Naye tender batao");
		say("Isko rakh lo");
		say("nahi");
		expect(
			getState().tenders.filter((t) => t.status === "kept" && !t.bid),
		).toHaveLength(0);
		expect(getState().activity).toHaveLength(0);
	});

	it("asks the reason when none is given, then saves it (C2)", () => {
		say("Naye tender batao");
		const ask = say("Yeh hamare liye nahi");
		expect(ask.reply.choices.length).toBeGreaterThan(0);
		const id = ask.reply.tenders[0];
		say("समय कम है");
		say("haan");
		expect(tender(id)?.nfu_reason_code).toBe("too_little_time");
	});

	it("corrects before saving and undoes after (F9)", () => {
		say("Hum CCTV aur networking ka kaam karte hain, 10 lakh se 2 crore tak");
		say("nahi, 3 crore");
		say("haan");
		expect(getState().profile.value_max).toBe(3_00_00_000);
		say("wapas karo");
		say("haan");
		expect(getState().profile.value_max).toBe(2_00_00_000);
	});
});

describe("Round 2 core flow (task 2)", () => {
	it("briefing, details, eligibility, Go with a reason, saved after yes", () => {
		const brief = say("Aaj ka bid haal batao");
		expect(brief.reply.text).toMatch(/approval/);

		const details = say("Pehle wale ke baare mein batao");
		expect(details.reply.text).toMatch(/EMD/);
		const id = details.reply.tenders[0];

		const pq = say("Kya hum eligible hain?");
		expect(pq.intent.type).toBe("eligibility");
		expect(pq.reply.text).toMatch(/experience/);

		const go = say("Is mein Go karo, margin achha hai");
		expect(go.reply.confirm).toBe(true);
		expect(tender(id)?.bid?.decision ?? null).toBeNull();
		say("haan");
		expect(tender(id)?.bid).toMatchObject({
			decision: "go",
			decision_reason: "margin achha hai",
			bid_status: "go",
		});
		expect(tender(id)?.status).toBe("kept");
	});

	it("a Go without a reason asks for one (F7)", () => {
		say("Naye tender batao");
		const ask = say("Go karo");
		expect(ask.reply.text).toMatch(/वजह/);
		const confirm = say("repeat customer hai");
		expect(confirm.reply.confirm).toBe(true);
	});

	it("never submits on a portal (F8)", () => {
		const r = say("submit kar do");
		expect(r.intent.type).toBe("submit_request");
		expect(r.reply.text).toMatch(/portal/);
	});
});

describe("approvals, results and status (C6, C7, C8)", () => {
	it("approves a pending request after a yes", () => {
		say("Mere paas kya pending hai?");
		say("Pehla approve karo");
		say("haan");
		expect(getState().requests.find((r) => r.id === "r1")?.status).toBe(
			"approved",
		);
	});

	it("records a win with its value", () => {
		say("GHMC wala mil gaya, 42 lakh");
		say("haan");
		expect(tender("t21")?.bid).toMatchObject({
			result: "won",
			awarded_value: 42_00_000,
		});
	});

	it("records a loss with our rank, asking which bid", () => {
		const which = say("Haar gaye, doosre number par aaye");
		expect(which.reply.tenders.length).toBeGreaterThan(1);
		say("pehla");
		say("haan");
		const lost = getState().tenders.filter(
			(t) => t.bid?.result === "lost" && t.bid.our_rank === 2,
		);
		expect(lost.length).toBeGreaterThanOrEqual(2);
	});

	it("answers running bids, deadlines and EMDs due back", () => {
		expect(
			say("Kaun se bid chal rahe hain?").reply.tenders.length,
		).toBeGreaterThan(0);
		expect(say("Is hafte kaun si deadline hai?").reply.text).toMatch(
			/deadline/,
		);
		expect(say("Kaun se EMD wapas aane hain?").reply.text).toMatch(/EMD/);
	});
});

describe("start the Bid Manager agent (C9)", () => {
	it("keeps the tender and records the job after a yes, and never starts it twice", () => {
		say("Naye tender batao");
		const ask = say("Isko rakh lo aur kaam shuru karo");
		expect(ask.reply.confirm).toBe(true);
		const id = ask.reply.tenders[0];
		expect(tender(id)?.bid?.agent_job ?? null).toBeNull();
		say("haan");
		expect(tender(id)?.status).toBe("kept");
		expect(tender(id)?.bid?.agent_job).toMatchObject({ mode: "sample" });
		expect(say("Is tender par kaam shuru karo").reply.confirm).toBe(false);
	});
});
