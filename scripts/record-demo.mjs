// Record a silent walkthrough video of the core flows (docs/demo/walkthrough.webm) from the running app.
// A fake microphone "hears" each sentence, so the live transcript and the answers appear as in real use.
// Usage: BASE_URL=http://localhost:3000 node scripts/record-demo.mjs
// The final demo for submission should be recorded with a real voice (docs/demo/script.md).
import { mkdir, rename, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = fileURLToPath(new URL("../docs/demo/", import.meta.url));
const TMP = `${OUT}.recording`;

function fakeSpeech() {
	const w = window;
	w.__heard = [];
	class R {
		start() {
			const text = w.__heard.shift();
			setTimeout(() => {
				this.onstart?.();
				if (!text) {
					this.onerror?.({ error: "no-speech" });
					this.onend?.();
					return;
				}
				const words = text.split(" ");
				let i = 0;
				const tick = () => {
					i += 1;
					const final = i >= words.length;
					const r = Object.assign(
						[{ transcript: words.slice(0, i).join(" "), confidence: 0.93 }],
						{ isFinal: final },
					);
					this.onresult?.({ resultIndex: 0, results: [r] });
					if (final) this.onend?.();
					else setTimeout(tick, 170);
				};
				setTimeout(tick, 400);
			}, 150);
		}
		stop() {
			this.onend?.();
		}
		abort() {
			this.onend?.();
		}
	}
	w.SpeechRecognition = R;
	w.webkitSpeechRecognition = R;
	// Speak at roughly reading pace so the video can be followed.
	w.SpeechSynthesisUtterance = class {
		constructor(t) {
			this.text = t;
		}
	};
	Object.defineProperty(window, "speechSynthesis", {
		configurable: true,
		value: {
			speak(u) {
				setTimeout(() => u.onend?.(), Math.min(4200, 900 + u.text.length * 22));
			},
			cancel() {},
			getVoices: () => [
				{ lang: "hi-IN", name: "Hindi" },
				{ lang: "en-IN", name: "English" },
			],
			addEventListener() {},
		},
	});
}

await rm(TMP, { recursive: true, force: true });
await mkdir(TMP, { recursive: true });
const browser = await chromium.launch({
	channel: process.env.E2E_CHANNEL ?? "chrome",
});
const context = await browser.newContext({
	viewport: { width: 1280, height: 720 },
	recordVideo: { dir: TMP, size: { width: 1280, height: 720 } },
});
await context.addInitScript(fakeSpeech);
const page = await context.newPage();
const pause = (ms) => page.waitForTimeout(ms);

async function say(text, wait = 3800) {
	await page.evaluate((t) => window.__heard.unshift(t), text);
	await page.getByRole("button", { name: /^Start speaking/ }).click();
	await pause(wait);
}

await page.goto(BASE);
await pause(3000);
await page.mouse.wheel(0, 700);
await pause(1800);
await page.mouse.wheel(0, -700);
await pause(800);
await page.getByRole("link", { name: "Start without login" }).first().click();
await page.getByRole("heading", { name: "Talk", level: 1 }).waitFor();
await page.getByRole("button", { name: "Close the guide" }).click();
await pause(1200);

await say("Aaj ka bid haal batao", 6000);
await say("Pehle wale ke baare mein batao", 5500);
await say("Kya hum eligible hain?", 6500);
await page.evaluate(() => window.__heard.push("haan"));
await say("Is mein Go karo, margin achha hai", 9000);
await say("Mere paas kya pending hai?", 6500);
await say("Kaun se EMD wapas aane hain?", 6000);

await page.getByRole("link", { name: "Tenders" }).first().click();
await pause(1500);
await page.getByRole("tab", { name: /Our tenders/ }).click();
await pause(2500);
await page.getByRole("link", { name: "Activity log" }).first().click();
await pause(3000);

const video = page.video();
await context.close();
await browser.close();
await rename(await video.path(), `${OUT}walkthrough.webm`);
await rm(TMP, { recursive: true, force: true });
console.log(`written ${OUT}walkthrough.webm`);
