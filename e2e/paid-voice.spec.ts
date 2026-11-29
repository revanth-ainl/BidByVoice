// Paid voice providers end to end (BBV-53–62, 71), with the test provider the server offers when it runs with
// VOICE_FAKE=1. Against a server without it (for example the Docker image), these tests are skipped.
import { expect, test } from "./fixtures";

type W = Window & { __bbvFakeHeard?: string[]; __spoken: string[] };

test.beforeEach(async ({ request }) => {
	const status = await (await request.get("/api/voice/status")).json();
	test.skip(!status.fake, "needs a server started with VOICE_FAKE=1");
});

async function useTestProvider(
	page: import("@playwright/test").Page,
	key = "fake-key-123456",
) {
	const res = await page.request.post("/api/voice/keys", {
		data: { family: "fake", key },
	});
	expect(res.ok()).toBe(true);
	expect(await res.text()).not.toContain(key);
}

test("Voice settings: a key is saved without ever showing it, tested, and removed", async ({
	page,
}) => {
	await page.goto("/voice");
	await expect(
		page.getByRole("heading", { name: "Voice", level: 1 }),
	).toBeVisible();
	await page.getByLabel("Test provider API key").fill("fake-key-987654");
	await page.getByRole("button", { name: "Save key" }).last().click();
	await expect(page.getByText("••••7654")).toBeVisible();
	expect(await page.content()).not.toContain("fake-key-987654");
	await page.getByRole("button", { name: "Test speaking" }).click();
	await expect(page.getByText(/Working · \d+ ms/)).toBeVisible();
	// With a key set, the "no key" banner is gone; it comes back when the key is removed.
	await expect(page.getByText("No voice key added yet")).toHaveCount(0);
	await page.getByRole("button", { name: "Remove", exact: true }).click();
	await page.getByRole("button", { name: "Remove", exact: true }).click();
	await expect(page.getByLabel("Test provider API key")).toBeVisible();
	await expect(page.getByText("No voice key added yet")).toBeVisible();
});

test("a paid provider listens and speaks a whole turn; the browser voice is not used", async ({
	page,
	talk,
}) => {
	await useTestProvider(page);
	await talk.open();
	await expect(page.getByText("No voice key added yet")).toHaveCount(0);
	await page.evaluate(() => {
		(window as unknown as W).__bbvFakeHeard = ["Naye tender batao"];
	});
	await page.getByRole("button", { name: /^Start speaking/ }).click();
	await expect(talk.conversation()).toContainText("Naye tender batao");
	await expect(talk.lastAnswer()).toContainText("matched tender");
	// The reply went to the paid voice, so the browser's own voice said nothing.
	// A reply of several sentences, each made and played in turn.
	await expect(
		page.getByRole("button", { name: /^Start speaking/ }),
	).toBeVisible({ timeout: 15000 });
	expect(await talk.spoken()).toEqual([]);
	await page.goto("/voice");
	await expect(
		page.getByText(/s listened · [1-9][\d,]* characters spoken/),
	).toBeVisible();
});

test("no credit left: the reply falls back to the browser voice and says so once", async ({
	page,
	talk,
}) => {
	await useTestProvider(page, "fail:no_credit");
	await talk.open();
	await talk.tap("Aaj ka bid haal batao");
	await expect(
		page.getByText(/Test provider has no credit left; using the browser voice/),
	).toBeVisible();
	await expect
		.poll(async () => (await talk.spoken()).length)
		.toBeGreaterThan(0);
	await expect(
		page.getByRole("link", { name: "Voice settings" }).first(),
	).toBeVisible();
});

test("choosing the browser for one language keeps the free voice there", async ({
	page,
	talk,
}) => {
	await useTestProvider(page);
	await page.goto("/voice");
	await page.getByLabel("Speaking in हिंदी").selectOption("browser");
	await expect(
		page.getByRole("row", { name: /हिंदी/ }).getByText("In use: Browser"),
	).toHaveCount(1);
	await talk.open();
	await talk.tap("Aaj ka bid haal batao");
	await expect
		.poll(async () => (await talk.spoken()).length)
		.toBeGreaterThan(0);
});

test("a Gemini key alone listens and speaks for every language, not only in Live", async ({
	page,
}) => {
	await page.goto("/voice");
	await page.getByText(/More providers/).click();
	await page.getByLabel("Google Gemini API key").fill("gemini-test-key-4321");
	await page.getByRole("button", { name: "Save key" }).last().click();
	await expect(page.getByText("••••4321")).toBeVisible();
	for (const kind of ["Listening", "Speaking"])
		await expect(
			page.getByLabel(`${kind} in हिंदी`).locator("option:checked"),
		).toHaveText("Automatic (Google Gemini)");
	await expect(page.getByText("No voice key added yet")).toHaveCount(0);
});

test("Test speaking plays a real sample, and Play says which voice spoke", async ({
	page,
}) => {
	await useTestProvider(page);
	await page.goto("/voice");
	await page.getByRole("button", { name: "Test speaking" }).click();
	await expect(
		page.getByText(/Working · \d+ ms · you should have heard it/),
	).toBeVisible();
	await page
		.getByRole("button", { name: "Play a sample in हिंदी + English" })
		.click();
	await expect(page.getByText("Played with Test provider.")).toBeVisible();
});

test("when the paid voice fails, Play says why and which voice spoke instead", async ({
	page,
}) => {
	await useTestProvider(page, "fail:bad_key");
	await page.goto("/voice");
	await page
		.getByRole("button", { name: "Play a sample in हिंदी + English" })
		.click();
	await expect(
		page.getByText(
			"Test provider: key not accepted. Played with Browser instead.",
		),
	).toBeVisible();
});
