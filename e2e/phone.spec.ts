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
