// The acceptance flows with the sample-sentence buttons only, no typing (task 2, task 35, F13).
import { expect, test } from "./fixtures";

test("Round 2 core flow: briefing → details → eligibility → Go with a reason → saved (task 2)", async ({
	talk,
	page,
}) => {
	await talk.open();
	await talk.tap("Aaj ka bid haal batao");
	await expect(talk.lastAnswer()).toContainText("approval");

	await talk.tap("Naye tender batao");
	await talk.tap("Kya hum eligible hain?");
	await expect(talk.lastAnswer()).toContainText("experience");

	await talk.tap("Is mein Go karo, margin achha hai");
	const card = talk.lastAnswer();
	await expect(card).toContainText("Waiting for your yes");
	await card.getByRole("button", { name: "Haan" }).click();
	await expect(talk.conversation()).toContainText("Go save");

	await page.goto("/tenders");
	await page.getByRole("tab", { name: /Our tenders/ }).click();
	await expect(
		page.getByText("Campus networking and Wi-Fi for 12 district offices"),
	).toBeVisible();
	await expect(
		page.getByText("Go", { exact: true }).filter({ visible: true }).first(),
	).toBeVisible();
});

test("not for us asks the reason, offers reasons, and can be undone", async ({
	talk,
	page,
}) => {
	await talk.open();
	await talk.tap("Naye tender batao");
	await talk.tap("Teesra wala hamare liye nahi, value bahut kam hai");
	await talk.lastAnswer().getByRole("button", { name: "Haan" }).click();
	await expect(talk.conversation()).toContainText("हटा दिया");

	await page.goto("/tenders");
	await page.getByRole("tab", { name: /Not for us/ }).click();
	await expect(
		page.getByText("CCTV cameras and NVR for hostel blocks"),
	).toBeVisible();

	await page.goto("/talk");
	await talk.tap("Wapas karo");
	await talk.lastAnswer().getByRole("button", { name: "Haan" }).click();
	await expect(talk.conversation()).toContainText("वापस कर दिया");
});

test("approvals, results and status questions (C6, C7, C8)", async ({
	talk,
}) => {
	await talk.open();
	await talk.tap("Mere paas kya pending hai?");
	await expect(talk.lastAnswer()).toContainText("3 चीज़ें");
	await talk.tap("Pehla approve karo");
	await talk.lastAnswer().getByRole("button", { name: "Haan" }).click();
	await expect(talk.conversation()).toContainText("मंज़ूर कर दिया");

	await talk.tap("GHMC wala mil gaya, 42 lakh");
	await talk.lastAnswer().getByRole("button", { name: "Haan" }).click();
	await expect(talk.conversation()).toContainText("बधाई हो");

	await talk.tap("Kaun se EMD wapas aane hain?");
	await expect(talk.lastAnswer()).toContainText("EMD वापस");
});

test("asking it to submit is refused politely (F8)", async ({ page, talk }) => {
	await talk.open();
	// Talking is the default: the typing field appears only after the keyboard button.
	await expect(page.getByLabel("Type a sentence")).toHaveCount(0);
	await page.getByRole("button", { name: "Type instead" }).click();
	await page.getByLabel("Type a sentence").fill("submit kar do");
	await page.getByRole("button", { name: "Send" }).click();
	await expect(talk.lastAnswer()).toContainText(
		"portal पर bid submit नहीं करता",
	);
});
