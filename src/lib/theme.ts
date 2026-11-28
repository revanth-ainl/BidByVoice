// Two themes. With no choice saved, the page follows the device (light or dark); a choice is kept.
export const THEME_KEY = "bbv-theme";

export type Theme = "dark" | "light";

/** Runs before the first paint (inline in <head>), so the page never flashes the wrong theme. */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");var d=t?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;

export function currentTheme(): Theme {
	if (typeof document === "undefined") return "light";
	return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function applyTheme(theme: Theme) {
	document.documentElement.classList.toggle("dark", theme === "dark");
	try {
		localStorage.setItem(THEME_KEY, theme);
	} catch {
		// Private mode: the theme still applies for this visit.
	}
}
