// End-to-end tests: the real app in a real browser, with a fake speech engine standing in for the
// microphone and the voices (e2e/fixtures.ts). Run against a running app (BASE_URL, for example the
// Docker container on port 3000), or let this start `next start` on port 3100 after `pnpm build`.
import { defineConfig, devices } from "@playwright/test";

const BASE_URL = process.env.BASE_URL;

export default defineConfig({
	testDir: "e2e",
	fullyParallel: true,
	retries: 0,
	reporter: [["list"]],
	use: {
		baseURL: BASE_URL ?? "http://localhost:3100",
		// The installed Chrome by default; set E2E_CHANNEL="" to use Playwright's own Chromium.
		channel: process.env.E2E_CHANNEL ?? "chrome",
		trace: "retain-on-failure",
		// Paid voices play audio without a further tap, as after a tap on the mic in real use.
		launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] },
	},
	projects: [
		{
			name: "desktop",
			use: {
				...devices["Desktop Chrome"],
				channel: process.env.E2E_CHANNEL ?? "chrome",
			},
		},
		{
			name: "phone",
			use: {
				...devices["Pixel 7"],
				channel: process.env.E2E_CHANNEL ?? "chrome",
			},
			testMatch: /phone\.spec\.ts/,
		},
	],
	webServer: BASE_URL
		? undefined
		: {
				command: "pnpm start -p 3100",
				url: "http://localhost:3100",
				reuseExistingServer: true,
			},
});
