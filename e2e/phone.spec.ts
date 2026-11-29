// A phone: bottom navigation, the compact dock, and the core flow by tapping.
import { expect, test } from "./fixtures";

test("phone: the dock leaves room for the conversation and the flow works", async ({
	page,
	talk,
}) => {
	await talk.open();
	const nav = page.getByRole("navigation", { name: "Main" }).last();
	await expect(nav).toBeVisible();
	await talk.tap("Aaj ka bid haal batao");
	await expect(talk.lastAnswer()).toBeInViewport();
	await nav.getByRole("link", { name: "Tenders" }).click();
	await expect(page).toHaveURL(/\/tenders$/);
	await expect(
		page.getByText("Campus networking and Wi-Fi for 12 district offices"),
	).toBeVisible();
});

test("phone: the raised mic in the tab bar listens on any screen", async ({
	page,
	talk,
	isMobile,
}) => {
	test.skip(!isMobile, "The tab bar shows on phones only.");
	await page.goto("/activity");
	const nav = page.getByRole("navigation", { name: "Main" }).last();
	await expect(nav.getByRole("link", { name: "Voice" })).toBeVisible();
	await talk.willHear("Aaj ka bid haal batao");
	await nav.getByRole("button", { name: /^Start speaking/ }).click();
	const sheet = page.getByRole("region", { name: "Voice" });
	await expect(sheet).toContainText("approval");
	await expect(page).toHaveURL(/\/activity$/);

	// On Talk the tab-bar mic is the only mic.
	await talk.open();
	await expect(
		page.getByRole("button", { name: /^Start speaking/ }),
	).toHaveCount(1);
});
