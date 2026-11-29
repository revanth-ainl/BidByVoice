// Voice everywhere: the mic is on every screen and listens in place, without going to Talk.
import { expect, test } from "./fixtures";

test("the floating mic on Tenders listens in place, and the list follows the spoken filter", async ({
	page,
	talk,
}) => {
	await page.goto("/tenders");
	await talk.willHear("Sirf 50 lakh se upar wale, is hafte band hone wale");
	await page.getByRole("button", { name: /^Start speaking/ }).click();

	const sheet = page.getByRole("region", { name: "Voice" });
	await expect(sheet).toContainText(
		"Sirf 50 lakh se upar wale, is hafte band hone wale",
	);
	await expect(page).toHaveURL(/\/tenders$/);
	// The filter shows on the list behind the sheet.
	await expect(page.getByText("Value from ₹50 L")).toBeVisible();

	// The whole conversation is one link away.
	await sheet.getByRole("link", { name: /Open conversation/ }).click();
	await expect(page).toHaveURL(/\/talk$/);
	await expect(talk.conversation()).toContainText("Sirf 50 lakh se upar wale");
});

test("in a tender panel, “Ask about it by voice” listens there and the change waits for a yes", async ({
	page,
	talk,
}) => {
	await page.goto("/tenders");
	await page
		.getByText("Campus networking and Wi-Fi for 12 district offices")
		.first()
		.click();
	await talk.willHear("Isko rakh lo");
	await page.getByRole("button", { name: "Ask about it by voice" }).click();

	const sheet = page.getByRole("region", { name: "Voice" });
	await expect(sheet).toContainText("Waiting for your yes");
	await expect(page).toHaveURL(/\/tenders$/);
	await sheet.getByRole("button", { name: "Haan" }).click();
	await expect(sheet).not.toContainText("Waiting for your yes");

	await page.goto("/activity");
	await expect(
		page.getByText(/Campus networking and Wi-Fi/).first(),
	).toBeVisible();
});

test("the space bar listens on any screen", async ({ page, talk }) => {
	await page.goto("/activity");
	await expect(
		page.getByRole("heading", { name: "Activity log", level: 1 }),
	).toBeVisible();
	await talk.willHear("Aaj ka bid haal batao");
	await page.locator("body").click({ position: { x: 5, y: 300 } });
	await page.keyboard.press("Space");
	const sheet = page.getByRole("region", { name: "Voice" });
	await expect(sheet).toContainText("Aaj ka bid haal batao");
	await expect(sheet).toContainText("approval");
});

test("Talk opens with a big mic that listens, and the first-visit line goes after the first spoken sentence", async ({
	page,
	talk,
}) => {
	await talk.open();
	await expect(
		page.getByRole("button", { name: /^Start speaking/ }),
	).toHaveCount(1);
	const hero = page.getByRole("region", { name: "Ask by voice" });
	await expect(hero).toContainText("Your browser asks for the microphone once");
	await talk.willHear("Aaj ka bid haal batao");
	await hero.getByRole("button", { name: "Tap and ask" }).click();
	await expect(talk.lastAnswer()).toContainText("approval");
	await page.reload();
	await expect(
		page.getByRole("heading", { name: "Talk", level: 1 }),
	).toBeVisible();
	await expect(hero).toBeVisible();
	await expect(hero).not.toContainText("asks for the microphone once");
});

test("Talk's first screen shows today's figures and the pipeline, and a tap asks it", async ({
	page,
	talk,
}) => {
	await talk.open();
	for (const label of [
		"New matches",
		"Closing in 3 days",
		"Waiting for you",
		"Running bids",
		"EMD due back",
		"Value in play",
	])
		await expect(
			page.getByRole("button", { name: new RegExp(label) }),
		).toBeVisible();
	const pipeline = page.getByRole("region", {
		name: "Your bids, from match to win",
	});
	for (const stage of ["Matched", "Kept", "Go", "Submitted", "Won"])
		await expect(pipeline).toContainText(stage);
	await page.getByRole("button", { name: /EMD due back/ }).click();
	await expect(talk.lastAnswer()).toContainText("EMD");
});

test("Voice settings can turn the mic sounds off", async ({ page }) => {
	await page.goto("/voice");
	const sounds = page.getByRole("switch", { name: "Play mic sounds" });
	await expect(sounds).toBeChecked();
	await sounds.click();
	await expect(sounds).not.toBeChecked();
	await page.reload();
	await expect(
		page.getByRole("switch", { name: "Play mic sounds" }),
	).not.toBeChecked();
});

test("an answer can be played again", async ({ page, talk }) => {
	await talk.open();
	await talk.tap("Aaj ka bid haal batao");
	await expect(talk.lastAnswer()).toContainText("approval");
	await expect
		.poll(async () => (await talk.spoken()).length)
		.toBeGreaterThan(0);
	const before = (await talk.spoken()).length;
	await talk
		.lastAnswer()
		.getByRole("button", { name: "Play this answer again" })
		.click();
	await expect
		.poll(async () => (await talk.spoken()).length)
		.toBeGreaterThan(before);
});

test("the tender panel's sentences run in place, and Activity offers Undo on the latest change", async ({
	page,
}) => {
	await page.goto("/tenders");
	await page.getByText("CCTV upgrade for zonal offices").first().click();
	await page.getByRole("button", { name: "“Isko rakh lo”" }).click();
	const sheet = page.getByRole("region", { name: "Voice" });
	await expect(sheet).toContainText("Waiting for your yes");
	await sheet.getByRole("button", { name: "Haan" }).click();
	await expect(sheet).not.toContainText("Waiting for your yes");

	await page.goto("/activity");
	await page.getByRole("button", { name: "Undo", exact: true }).click();
	await expect(sheet).toContainText("Waiting for your yes");
	await sheet.getByRole("button", { name: "Haan" }).click();
	await expect(page.getByText(/^Undid:/).first()).toBeVisible();
	await expect(
		page.getByRole("button", { name: "Undo", exact: true }),
	).toHaveCount(0);
});

test("Voice settings shows the free and recommended providers first, the rest folded", async ({
	page,
}) => {
	await page.goto("/voice");
	await expect(
		page.getByText("Recommended for Hindi and Telugu"),
	).toBeVisible();
	await expect(page.getByText("Deepgram", { exact: true })).toBeHidden();
	await page.getByText(/More providers/).click();
	await expect(page.getByText("Deepgram", { exact: true })).toBeVisible();
});
