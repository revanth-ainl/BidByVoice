// The homepage, brand assets and no-login entry (task 49, 45).
import { expect, test } from "./fixtures";

test("homepage explains voice and tenders, and starts without login", async ({
	page,
}) => {
	await page.goto("/");
	await expect(page).toHaveTitle(/BidByVoice/);
	await expect(page.getByRole("heading", { level: 1 })).toContainText(
		"Find government tenders",
	);
	for (const id of ["inside", "voice", "how", "languages"])
		await expect(page.locator(`section#${id} h2`)).toBeVisible();
	await expect(page.locator("section#how")).toContainText(
		"How a government tender works",
	);
	await expect(page.getByText(/sign in/i)).toHaveCount(0);
	// The showcase turns through real panels; a tab chooses one.
	const tabs = page.getByRole("tablist", { name: "Inside BidByVoice" });
	await tabs.getByRole("tab", { name: "Eligibility" }).click();
	await expect(
		page.getByRole("tabpanel", { name: "Eligibility" }),
	).toContainText("To close it");
	await tabs.getByRole("tab", { name: "Your yes first" }).click();
	await expect(
		page.getByRole("tabpanel", { name: "Your yes first" }),
	).toContainText("Waiting for your yes");
	// Planned work is labelled as such, apart from what works today.
	await expect(
		page.getByText("Coming next", { exact: true }).first(),
	).toBeVisible();
	await page.getByRole("link", { name: "Start without login" }).first().click();
	await expect(page).toHaveURL(/\/talk$/);
	await expect(
		page.getByRole("heading", { name: "Talk", level: 1 }),
	).toBeVisible();
});

test("favicon, app icons, manifest and share image are served", async ({
	page,
	request,
}) => {
	await page.goto("/");
	await expect(
		page.locator('link[rel="icon"][href^="/favicon.ico"]'),
	).toHaveCount(1);
	await expect(page.locator('link[rel="icon"][href^="/icon.svg"]')).toHaveCount(
		1,
	);
	await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
	for (const path of [
		"/favicon.ico",
		"/icon.svg",
		"/apple-icon.png",
		"/icon-512.png",
		"/opengraph-image",
	]) {
		expect((await request.get(path)).status(), path).toBe(200);
	}
	const manifest = await (await request.get("/manifest.webmanifest")).json();
	expect(manifest.name).toBe("BidByVoice");
	expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
});

test("an unknown address shows the branded page with a way back", async ({
	page,
}) => {
	await page.goto("/no-such-page");
	await expect(
		page.getByRole("heading", { name: "This page does not exist" }),
	).toBeVisible();
	await page.getByRole("link", { name: "Start without login" }).click();
	await expect(page).toHaveURL(/\/talk$/);
});

test("the app never names another of our products", async ({ page }) => {
	for (const path of ["/", "/talk", "/tenders", "/activity"]) {
		await page.goto(path);
		// Our other products are all named "AI…Layer"; none may appear (F16).
		await expect(page.locator("body")).not.toContainText(
			/\bAI[A-Z][a-z]+Layer\b/,
		);
	}
});
