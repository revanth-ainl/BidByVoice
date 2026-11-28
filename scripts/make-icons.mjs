// Make the favicon and app icons from the mark in src/brand/logo.ts.
//
// Run from the repository root:  node scripts/make-icons.mjs   (uses the Playwright browser, Chrome)
// Writes: src/app/icon.svg, src/app/favicon.ico, src/app/apple-icon.png,
//         public/icon-192.png, public/icon-512.png, public/icon-maskable-512.png
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { logoSvg } from "../src/brand/logo.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = (...p) => join(ROOT, ...p);

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();

/** Draw the mark at `px` pixels and return the PNG bytes (transparent outside the tile). */
async function png(px, options = {}) {
	await page.setViewportSize({ width: px, height: px });
	const svg = logoSvg({ ...options, title: null }).replace(
		"<svg ",
		`<svg width="${px}" height="${px}" style="display:block" `,
	);
	await page.setContent(
		`<html><body style="margin:0;background:transparent">${svg}</body></html>`,
	);
	return page.screenshot({
		omitBackground: true,
		clip: { x: 0, y: 0, width: px, height: px },
	});
}

/** An .ico holding PNG images, one per size. */
function ico(images) {
	const header = Buffer.alloc(6);
	header.writeUInt16LE(0, 0);
	header.writeUInt16LE(1, 2);
	header.writeUInt16LE(images.length, 4);
	let offset = 6 + 16 * images.length;
	const entries = images.map(({ px, data }) => {
		const e = Buffer.alloc(16);
		e.writeUInt8(px >= 256 ? 0 : px, 0);
		e.writeUInt8(px >= 256 ? 0 : px, 1);
		e.writeUInt16LE(1, 4);
		e.writeUInt16LE(32, 6);
		e.writeUInt32LE(data.length, 8);
		e.writeUInt32LE(offset, 12);
		offset += data.length;
		return e;
	});
	return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

writeFileSync(out("src/app/icon.svg"), `${logoSvg({ id: "g" })}\n`);
const favicon = [];
for (const px of [16, 32, 48]) favicon.push({ px, data: await png(px) });
writeFileSync(out("src/app/favicon.ico"), ico(favicon));
// Apple rounds the corners itself: a square tile.
writeFileSync(out("src/app/apple-icon.png"), await png(180, { square: true }));
writeFileSync(out("public/icon-192.png"), await png(192));
writeFileSync(out("public/icon-512.png"), await png(512));
// Maskable: a full-bleed tile with the mark inside the safe zone.
writeFileSync(
	out("public/icon-maskable-512.png"),
	await png(512, { square: true, inset: 0.12 }),
);

await browser.close();
console.log("icons written");
