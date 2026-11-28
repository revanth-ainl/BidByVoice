// Print the pitch deck (docs/pitch/deck.html) to a text-based PDF with Chrome.
// Run from the repository root:  node scripts/make-deck.mjs   (uses @playwright/test and the installed Chrome)
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const html = fileURLToPath(new URL("../docs/pitch/deck.html", import.meta.url));
const pdf = fileURLToPath(
	new URL("../docs/pitch/BidByVoice-pitch.pdf", import.meta.url),
);

const browser = await chromium.launch({
	channel: process.env.E2E_CHANNEL ?? "chrome",
});
const page = await browser.newPage();
await page.goto(`file://${html}`);
await page.pdf({
	path: pdf,
	width: "1280px",
	height: "720px",
	printBackground: true,
});
await browser.close();
console.log(`written ${pdf}`);
