// The deadline strip: the next two weeks with a dot per tender closing, on Talk and Tenders. A tapped day
// asks "what closes that day?" as if spoken; the same question can be said.
import { expect, test } from "./fixtures";

test("Talk: the strip shows two weeks, and a tapped day reads out what closes", async ({
	page,
	talk,
}) => {
	await talk.open();
	const strip = page.getByRole("region", {
		name: "Closing in the next two weeks",
	});
	await expect(strip.getByRole("button")).toHaveCount(14);
	await expect(strip.getByRole("button").first()).toHaveAccessibleName(
		/^Today, /,
	);
	// The first day with something closing.
	const busy = strip
		.getByRole("button", { name: /\d+ tenders? close$/ })
		.first();
	await busy.click();
	await expect(talk.conversation()).toContainText(
		"kaun se tender band ho rahe hain",
	);
	await expect(talk.lastAnswer()).toContainText("बंद");
});

test("a day can be asked by voice, in English too", async ({ page, talk }) => {
	await talk.open();
	await talk.chooseLanguage("en");
	await talk.say("Which tenders close tomorrow?");
	await expect(talk.lastAnswer()).toContainText(
		/Tomorrow, (\d+ tenders? close|no tender closes)/,
	);
	await expect(page).toHaveURL(/\/talk$/);
});

test("Tenders: a tapped day is answered in place", async ({ page }) => {
	await page.goto("/tenders");
	const strip = page.getByRole("region", {
		name: "Closing in the next two weeks",
	});
	await strip.getByRole("button").nth(1).click();
	const sheet = page.getByRole("region", { name: "Voice" });
	await expect(sheet).toContainText("Kal kaun se tender band ho rahe hain?");
	await expect(page).toHaveURL(/\/tenders$/);
});
