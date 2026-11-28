// The BidByVoice mark: a tender page that speaks. A page with its corner folded is also a speech
// bubble, and a voice wave is written on it. One source for every place the mark appears: the app
// (components/Logo.tsx), the share image, and the favicon and app icons (scripts/make-icons.mjs).
// Plain data and string building only, so Node can run it directly.

export const LOGO = {
	/** The drawing grid: 64 x 64. */
	size: 64,
	/** Corner radius of the tile, close to an app icon's. */
	radius: 14.5,
	tile: { top: "#2997FF", bottom: "#0066E0" },
	/** The page, with its speech tail under the bottom-left corner. */
	page: {
		d: "M21 9 H38 L47 18 V43 a4 4 0 0 1 -4 4 H28 L21 55 V47 a4 4 0 0 1 -4 -4 V13 a4 4 0 0 1 4 -4 Z",
		fill: "#FFFFFF",
	},
	/** The folded corner. */
	fold: { d: "M38 9 V14 a4 4 0 0 0 4 4 H47 Z", fill: "#A9CFFF" },
	/** The voice wave on the page. */
	wave: {
		fill: "#0071E3",
		width: 3.8,
		gap: 2.7,
		centerX: 32,
		centerY: 28,
		heights: [9, 19, 13, 6],
	},
};

export function logoBars() {
	const { width, gap, centerX, centerY, heights } = LOGO.wave;
	const total = heights.length * width + (heights.length - 1) * gap;
	const left = centerX - total / 2;
	return heights.map((h, i) => ({
		x: Math.round((left + i * (width + gap)) * 100) / 100,
		y: centerY - h / 2,
		width,
		height: h,
	}));
}

/**
 * The mark as an SVG document.
 * `square`: no rounded corners (Apple and maskable icons round them themselves).
 * `inset`: shrink the drawing on the tile by this share of each side (maskable icons' safe zone).
 */
export function logoSvg({
	id = "bbv-tile",
	square = false,
	inset = 0,
	title = "BidByVoice",
}: {
	id?: string;
	square?: boolean;
	inset?: number;
	title?: string | null;
} = {}): string {
	const s = LOGO.size;
	const k = 1 - 2 * inset;
	const move = inset
		? ` transform="translate(${s * inset} ${s * inset}) scale(${k})"`
		: "";
	const bars = logoBars()
		.map(
			(b) =>
				`<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" rx="${b.width / 2}" fill="${LOGO.wave.fill}"/>`,
		)
		.join("");
	return (
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}">` +
		(title ? `<title>${title}</title>` : "") +
		`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">` +
		`<stop offset="0" stop-color="${LOGO.tile.top}"/><stop offset="1" stop-color="${LOGO.tile.bottom}"/>` +
		`</linearGradient></defs>` +
		`<rect width="${s}" height="${s}" rx="${square ? 0 : LOGO.radius}" fill="url(#${id})"/>` +
		`<g${move}><path d="${LOGO.page.d}" fill="${LOGO.page.fill}"/>` +
		`<path d="${LOGO.fold.d}" fill="${LOGO.fold.fill}"/>${bars}</g></svg>`
	);
}
