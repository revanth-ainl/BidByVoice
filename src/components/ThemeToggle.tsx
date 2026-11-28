"use client";
import { useEffect, useState } from "react";
import { applyTheme, currentTheme, type Theme } from "@/lib/theme";
import { IconMoon, IconSun } from "./icons";
import { cx } from "./ui";

export function ThemeToggle({ className }: { className?: string }) {
	const [theme, setTheme] = useState<Theme>("light");
	useEffect(() => setTheme(currentTheme()), []);

	const next: Theme = theme === "dark" ? "light" : "dark";
	return (
		<button
			type="button"
			onClick={() => {
				applyTheme(next);
				setTheme(next);
			}}
			className={cx(
				"grid size-9 place-items-center rounded-full text-muted hover:bg-fill hover:text-ink",
				className,
			)}
			aria-label={`Switch to ${next} theme`}
			title={`Switch to ${next} theme`}
		>
			{theme === "dark" ? (
				<IconSun className="size-[18px]" />
			) : (
				<IconMoon className="size-[18px]" />
			)}
		</button>
	);
}
