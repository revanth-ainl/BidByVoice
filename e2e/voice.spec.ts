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

test("Telugu: the briefing and keep work in Telugu", async ({ talk, page }) => {
	await talk.open();
	await talk.chooseLanguages("Telugu", "English");
	await talk.say("ఈ రోజు బిడ్ సమాచారం చెప్పు");
	await expect(talk.lastAnswer()).toContainText("టెండర్లు");
	await talk.say("కొత్త టెండర్లు చెప్పు");
	await talk.willHear("అవును");
	await talk.say("దీన్ని ఉంచు");
	await expect(talk.conversation()).toContainText("ఉంచాను");
});

test("Kannada: the briefing and keep work in Kannada", async ({
	talk,
	page,
}) => {
	await talk.open();
	await talk.chooseLanguages("Kannada", "English");
	await talk.say("ಇವತ್ತಿನ ಬಿಡ್ ಮಾಹಿತಿ ಹೇಳಿ");
	// The answer is in Kannada script.
	await expect(talk.lastAnswer()).toContainText(/[\u0C80-\u0CFF]{3}/);
	await talk.say("ಹೊಸ ಟೆಂಡರ್‌ಗಳನ್ನು ಹೇಳಿ");
	await talk.willHear("ಹೌದು");
	await talk.say("ಇದನ್ನು ಇಟ್ಟುಕೊಳ್ಳಿ");
	await expect(talk.conversation()).toContainText("ಇಟ್ಟುಕೊಂಡೆ");
	const spoken = await talk.spoken();
	expect(spoken.some((t) => /[\u0C80-\u0CFF]/.test(t))).toBe(true);
	// Saved after the spoken yes, and logged with what was heard, in Kannada.
	await page.getByRole("link", { name: "Activity log" }).first().click();
	await expect(page.getByText(/Kept in Our tenders/)).toBeVisible();
	await expect(page.getByText("ಇದನ್ನು ಇಟ್ಟುಕೊಳ್ಳಿ")).toBeVisible();
	await expect(
		page.getByRole("main").getByText("ಕನ್ನಡ", { exact: true }),
	).toBeVisible();
});

test("two languages: it answers in whichever one is spoken", async ({
	talk,
	page,
}) => {
	await talk.open();
	await talk.chooseLanguages("Telugu", "English");
	await talk.say("ఈ రోజు బిడ్ సమాచారం చెప్పు");
	await expect(talk.lastAnswer()).toContainText(/[\u0C00-\u0C7F]{3}/);
	await talk.say("Read the new tenders.");
	await expect(talk.lastAnswer()).toContainText("matched tender");
	await expect(talk.lastAnswer()).not.toContainText(/[\u0C00-\u0C7F]/);
	// The mic listens in Telugu, whose recogniser also takes English words.
	await expect(
		page.getByRole("button", { name: /^Start speaking \(తెలుగు\)/ }),
	).toBeVisible();
});

test("languages: up to two, and never none", async ({ page, talk }) => {
	await talk.open();
	await page.getByRole("button", { name: /^Languages you speak/ }).click();
	const box = (n: string) =>
		page
			.getByRole("dialog", { name: "Languages you speak" })
			.getByRole("checkbox", { name: new RegExp(n) });
	// Hindi and English to start with: a third cannot be added.
	await expect(box("English")).toBeChecked();
	await expect(box("Hindi")).toBeChecked();
	await expect(box("Telugu")).toBeDisabled();
	await expect(box("Kannada")).toBeDisabled();
	// Remove English: Hindi alone stays and cannot be removed; any other can be added.
	await box("English").uncheck();
	await expect(box("Hindi")).toBeDisabled();
	await expect(box("Kannada")).toBeEnabled();
	await box("Kannada").check();
	await expect(
		page.getByRole("button", { name: "Languages you speak: हिंदी and ಕನ್ನಡ" }),
	).toBeVisible();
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
