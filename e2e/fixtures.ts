// A fake speech engine for end-to-end tests. It replaces the browser's speech recognition and voices,
// so a test can "say" a sentence: it is heard, understood and answered exactly as real speech would be.
import { test as base, expect, type Page } from "@playwright/test";

/** Runs in the page before the app: SpeechRecognition hears the queued sentences; voices record what is spoken. */
function installFakeSpeech(options: { noRecognition: boolean }) {
	const w = window as unknown as Record<string, unknown> & {
		__heard: string[];
		__spoken: string[];
	};
	w.__heard = [];
	w.__spoken = [];
	class FakeRecognition {
		lang = "";
		interimResults = false;
		continuous = false;
		maxAlternatives = 1;
		onstart: (() => void) | null = null;
		onspeechstart: (() => void) | null = null;
		onresult: ((e: unknown) => void) | null = null;
		onerror: ((e: { error: string }) => void) | null = null;
		onend: (() => void) | null = null;
		private ended = false;
		start() {
			const text = w.__heard.shift();
			setTimeout(() => {
				this.onstart?.();
				if (!text) {
					this.onerror?.({ error: "no-speech" });
					this.end();
					return;
				}
				const half = text.slice(0, Math.ceil(text.length / 2));
				const result = (t: string, isFinal: boolean) =>
					Object.assign([{ transcript: t, confidence: 0.92 }], { isFinal });
				this.onresult?.({ resultIndex: 0, results: [result(half, false)] });
				setTimeout(() => {
					this.onresult?.({ resultIndex: 0, results: [result(text, true)] });
					this.end();
				}, 60);
			}, 40);
		}
		private end() {
			if (this.ended) return;
			this.ended = true;
			this.onend?.();
		}
		stop() {
			this.end();
		}
		abort() {
			this.end();
		}
	}
	if (options.noRecognition) {
		delete w.SpeechRecognition;
		delete w.webkitSpeechRecognition;
	} else {
		w.SpeechRecognition = FakeRecognition;
		w.webkitSpeechRecognition = FakeRecognition;
	}
	class FakeUtterance {
		text: string;
		lang = "";
		rate = 1;
		voice: unknown = null;
		onend: (() => void) | null = null;
		onerror: (() => void) | null = null;
		constructor(text: string) {
			this.text = text;
		}
	}
	w.SpeechSynthesisUtterance = FakeUtterance;
	Object.defineProperty(window, "speechSynthesis", {
		configurable: true,
		value: {
			speak(u: FakeUtterance) {
				w.__spoken.push(u.text);
				setTimeout(() => u.onend?.(), 5);
			},
			cancel() {},
			getVoices: () => [
				{ lang: "hi-IN", name: "Fake Hindi" },
				{ lang: "te-IN", name: "Fake Telugu" },
				{ lang: "en-IN", name: "Fake English" },
			],
			addEventListener() {},
		},
	});
}

type Fixtures = { talk: Talk; noMic: boolean };

export class Talk {
	constructor(readonly page: Page) {}

	async open() {
		await this.page.goto("/talk");
		await expect(
			this.page.getByRole("heading", { name: "Talk", level: 1 }),
		).toBeVisible();
	}

	/** Choose the languages spoken (by English name), unticking the others first. */
	async chooseLanguages(
		...want: Array<"Hindi" | "Telugu" | "Kannada" | "English">
	) {
		await this.page
			.getByRole("button", { name: /^Languages you speak/ })
			.click();
		const box = (name: string) =>
			this.page
				.getByRole("dialog", { name: "Languages you speak" })
				.getByRole("checkbox", { name: new RegExp(name) });
		for (const name of ["Hindi", "Telugu", "Kannada", "English"])
			if (!want.includes(name as never) && (await box(name).isChecked()))
				await box(name).uncheck();
		for (const name of want)
			if (!(await box(name).isChecked())) await box(name).check();
		await this.page.keyboard.press("Escape");
	}

	/** Queue sentences the fake microphone will hear, one per listen. */
	async willHear(...sentences: string[]) {
		await this.page.evaluate((s) => {
			(window as unknown as { __heard: string[] }).__heard.push(...s);
		}, sentences);
	}

	/** Say a sentence now: it is heard first (before anything queued for later), then the mic is tapped. */
	async say(sentence: string) {
		await this.page.evaluate((s) => {
			(window as unknown as { __heard: string[] }).__heard.unshift(s);
		}, sentence);
		await this.page.getByRole("button", { name: /^Start speaking/ }).click();
	}

	/** Tap a sample sentence, opening the full list if it is not among the first five. */
	async tap(sentence: string) {
		const chip = this.page.getByRole("button", { name: sentence, exact: true });
		if (!(await chip.first().isVisible())) {
			const more = this.page.getByRole("button", { name: /More sentences/ });
			if (await more.isVisible()) await more.click();
		}
		await chip.first().click();
	}

	conversation() {
		return this.page.getByRole("list", { name: "Conversation" });
	}

	lastAnswer() {
		// Messages only, not the tender rows listed inside a message.
		return this.conversation().locator(":scope > li").last();
	}

	/** Everything the app has spoken aloud, in order. */
	async spoken(): Promise<string[]> {
		return this.page.evaluate(
			() => (window as unknown as { __spoken: string[] }).__spoken,
		);
	}
}

export const test = base.extend<Fixtures>({
	noMic: [false, { option: true }],
	page: async ({ page, noMic }, use) => {
		await page.addInitScript(installFakeSpeech, { noRecognition: noMic });
		await use(page);
	},
	talk: async ({ page }, use) => {
		await use(new Talk(page));
	},
});

export { expect };
