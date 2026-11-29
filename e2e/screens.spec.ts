// The Tenders and Activity screens, the details panel, saved state and Reset demo (26, 44, F10, C4).
import { expect, test } from "./fixtures";

test("Tenders: tabs, details panel with eligibility, filters spoken on Talk show as chips", async ({
	page,
	talk,
}) => {
	await page.goto("/tenders");
	await expect(page.getByRole("tab", { name: /Matched 8/ })).toBeVisible();
	await page.getByText("CCTV upgrade for zonal offices").click();
	const panel = page.getByRole("dialog");
	await expect(panel).toContainText("Eligibility");
	await expect(panel).toContainText("Why this match %");
	await page.keyboard.press("Escape");
	await expect(panel).toHaveCount(0);

	await talk.open();
	await talk.tap("Naye tender batao");
	await page.getByRole("button", { name: "Type instead" }).click();
	await page.getByLabel("Type a sentence").fill("sirf 50 lakh se upar wale");
	await page.getByRole("button", { name: "Send" }).click();
	await page.goto("/tenders");
	await expect(page.getByText("Value from ₹50 L")).toBeVisible();
	await page.getByRole("button", { name: "Clear filters" }).click();
	await expect(page.getByText("Value from ₹50 L")).toHaveCount(0);
});

test("changes survive a reload and Reset demo starts again (task 44)", async ({
	page,
	talk,
}) => {
	await talk.open();
	await talk.tap("Naye tender batao");
	await talk.tap("Isko rakh lo");
	await talk.lastAnswer().getByRole("button", { name: "Haan" }).click();
	await page.reload();
	await page.goto("/tenders");
	await expect(page.getByRole("tab", { name: /Our tenders 6/ })).toBeVisible();

	await page.getByRole("button", { name: "Settings" }).click();
	const settings = page.getByRole("dialog", { name: "Settings" });
	await settings.getByRole("button", { name: "Reset demo" }).click();
	await settings.getByRole("button", { name: "Reset", exact: true }).click();
	await expect(page.getByRole("tab", { name: /Our tenders 5/ })).toBeVisible();
	await page.goto("/activity");
	await expect(page.getByText("No changes yet")).toBeVisible();
});

test("the top bar says the bid platform is not connected (task 27)", async ({
	page,
	request,
}) => {
	await page.goto("/talk");
	const chip = page.getByTitle(
		"Bid platform not connected; using sample data.",
	);
	await expect(chip).toBeVisible();
	await expect(chip).toContainText("Sample data");
	const status = await (await request.get("/api/connection")).json();
	expect(status).toMatchObject({ source: "sample", connected: false });
});

test("theme switch keeps the choice", async ({ page }) => {
	await page.goto("/talk");
	await page.getByRole("button", { name: "Settings" }).click();
	await page
		.getByRole("dialog", { name: "Settings" })
		.getByRole("button", { name: "Dark" })
		.click();
	await page.reload();
	await expect(page.locator("html")).toHaveClass(/dark/);
});

test("Tenders: sort by a column both ways, and a Status column on Our tenders", async ({
	page,
}) => {
	await page.goto("/tenders");
	const values = async () =>
		page
			.locator("main ul > li button > span:nth-child(2)")
			.allInnerTexts()
			.then((l) => l.map((v) => v.trim()));
	await page
		.getByRole("button", { name: /^Sort by Value, highest value first/ })
		.click();
	const desc = await values();
	await page
		.getByRole("button", { name: /^Sort by Value, lowest value first/ })
		.click();
	const asc = await values();
	expect(asc).toEqual([...desc].reverse());

	// Our tenders: each bid's stage in its own column, sortable.
	await page.getByRole("tab", { name: /Our tenders/ }).click();
	await expect(
		page.getByRole("button", { name: /^Sort by Status/ }),
	).toBeVisible();
	await expect(
		page.getByText("Under evaluation").filter({ visible: true }).first(),
	).toBeVisible();
});

test("Activity log: filter by how a change was given, and search", async ({
	page,
	talk,
}) => {
	await talk.open();
	await talk.tap("Naye tender batao");
	await talk.tap("Isko rakh lo");
	await talk.lastAnswer().getByRole("button", { name: "Haan" }).click();
	await page.getByRole("button", { name: "Type instead" }).click();
	await page
		.getByLabel("Type a sentence")
		.fill("Teesra wala hamare liye nahi, value bahut kam hai");
	await page.getByRole("button", { name: "Send" }).click();
	await talk.lastAnswer().getByRole("button", { name: "Haan" }).click();

	await page.goto("/activity");
	const rows = page.locator("main ol > li");
	await expect(rows).toHaveCount(2);
	await page.getByRole("button", { name: /^Typed/ }).click();
	await expect(rows).toHaveCount(1);
	await expect(rows.first()).toContainText("Typed");
	await page.getByRole("button", { name: /^All/ }).click();
	await page.getByLabel("Search the activity log").fill("Our tenders");
	await expect(rows).toHaveCount(1);
	await page.getByLabel("Search the activity log").fill("zzz");
	await expect(page.getByText("No change matches")).toBeVisible();
});

test("with no voice key, a red banner says the free voice is in use and links to Voice settings", async ({
	page,
}) => {
	await page.goto("/talk");
	const banner = page
		.getByRole("status")
		.filter({ hasText: "No voice key added yet" });
	await expect(banner).toBeVisible();
	await banner.getByRole("link", { name: "Add a key" }).click();
	await expect(page).toHaveURL(/\/voice$/);
	await expect(page.getByText("No voice key added yet")).toBeVisible();
});

test("with no voice key, the red strip is on every screen and stays in view while scrolling", async ({
	page,
	talk,
}) => {
	const strip = page
		.getByRole("status")
		.filter({ hasText: "No voice key added yet" });
	for (const path of ["/tenders", "/activity", "/voice"]) {
		await page.goto(path);
		await expect(strip).toBeVisible();
		await page.mouse.wheel(0, 5000);
		await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
		await expect(strip).toBeInViewport();
	}
	// A long conversation on Talk: the strip stays at the top.
	await talk.open();
	await talk.tap("Aaj ka bid haal batao");
	await talk.tap("Naye tender batao");
	await talk.tap("Doosra wala match kyun hai?");
	await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
	await expect(strip).toBeInViewport();
});
