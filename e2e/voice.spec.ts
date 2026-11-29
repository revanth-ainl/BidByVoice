// The voice path end to end: mic → words heard → understood → spoken reply → listens for yes (F1, F6, F17).
import { expect, test } from "./fixtures";

test("Module 1 by voice: briefing, list, why, keep with a spoken yes (task 35)", async ({
	talk,
	page,
}) => {
	await talk.open();

	await talk.say("Aaj ka bid haal batao");
	await expect(talk.lastAnswer()).toContainText("matched tender");

	await talk.say("Naye tender batao");
	const list = talk.lastAnswer();
	await expect(list).toContainText("सबसे अच्छे पहले");
	await expect(list.getByRole("link")).toHaveCount(3);

	await talk.say("Doosra wala match kyun hai?");
	await expect(talk.lastAnswer()).toContainText("match");

	// The read-back listens for the answer by itself: no second tap (F17).
	await talk.willHear("haan");
	await talk.say("Isko rakh lo");
	await expect(talk.conversation()).toContainText("रख लिया");

	const spoken = await talk.spoken();
	expect(spoken.some((t) => t.includes("Our tenders"))).toBe(true);

	await page.getByRole("link", { name: "Activity log" }).first().click();
	await expect(page.getByText(/Kept in Our tenders/)).toBeVisible();
	await expect(page.getByText("Spoken").first()).toBeVisible();
});

test("saying no after a read-back saves nothing (F6)", async ({
	talk,
	page,
}) => {
	await talk.open();
	await talk.say("Naye tender batao");
	await talk.willHear("nahi");
	await talk.say("Isko rakh lo");
	await expect(talk.conversation()).toContainText("कुछ नहीं बदला");
	await page.goto("/activity");
	await expect(page.getByText("No changes yet")).toBeVisible();
});

test("hands-free listens after every answer and stops after two silences (task 31)", async ({
	talk,
	page,
}) => {
	await talk.open();
	// Turning hands-free on is the one tap: it listens at once, then after every answer, so three
	// sentences are heard in a row without touching anything. They are queued first, because the
	// fake microphone hears silence at once where a real one would wait.
	await talk.willHear(
		"Aaj ka bid haal batao",
		"Naye tender batao",
		"Aur batao",
	);
	await page.getByRole("switch", { name: "Hands-free" }).click();
	await expect(talk.conversation()).toContainText("Aur batao");
	// "Aur batao" read the next page: the cards are numbered from 4.
	await expect(talk.lastAnswer()).toContainText("2 और हैं");
	// Nothing more is said: after two silences hands-free turns itself off.
	await expect(page.getByText(/Hands-free is on/)).toHaveCount(0, {
		timeout: 5000,
	});
});

test("Telugu: the briefing and keep work in Telugu", async ({ talk }) => {
	await talk.open();
	await talk.chooseLanguage("te");
	await talk.say("ఈ రోజు బిడ్ సమాచారం చెప్పు");
	await expect(talk.lastAnswer()).toContainText("టెండర్లు");
	await talk.say("కొత్త టెండర్లు చెప్పు");
	await talk.willHear("అవును");
	await talk.say("దీన్ని ఉంచు");
	await expect(talk.conversation()).toContainText("ఉంచాను");
});

test("one language at a time, from a plain list without Kannada", async ({
	page,
	talk,
}) => {
	await talk.open();
	const picker = page.getByLabel("Language you speak");
	await expect(picker).toHaveValue("hi");
	const options = await picker.locator("option").allInnerTexts();
	expect(options).toEqual(["हिंदी + English", "తెలుగు", "English"]);
	await expect(page.getByRole("checkbox")).toHaveCount(0);
	// Picking another language replaces the first; the mic listens in it.
	await picker.selectOption("en");
	await expect(picker).toHaveValue("en");
	await expect(
		page.getByRole("button", { name: /^Start speaking \(English\)/ }),
	).toBeVisible();
	await talk.say("Read the new tenders.");
	await expect(talk.lastAnswer()).toContainText("matched tender");
});

test.describe("a browser without speech recognition", () => {
	test.use({ noMic: true });

	test("says so plainly, and the flow still works by tapping (F13)", async ({
		talk,
		page,
	}) => {
		await talk.open();
		await expect(page.getByText("This browser cannot listen")).toBeVisible();
		await talk.tap("Aaj ka bid haal batao");
		await expect(talk.lastAnswer()).toContainText("matched tender");
	});
});
