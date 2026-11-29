"use client";
// Top bar controls: the language spoken (one at a time), and one Settings menu (appearance, reset the demo).
// Kept quiet on purpose: the main action on every screen is elsewhere.
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { resetContext } from "@/conversation/engine";
import { clearMessages } from "@/conversation/messages";
import {
	LANGUAGE_LABEL,
	type Language,
	OFFERED_LANGUAGES,
} from "@/domain/types";
import { applyTheme, currentTheme, type Theme } from "@/lib/theme";
import { stopSpeaking } from "@/speech/voice";
import { resetDemo, setLanguages, useDemoSelect } from "@/state/store";
import {
	IconChevronDown,
	IconEllipsis,
	IconMoon,
	IconReset,
	IconSpeaker,
	IconSun,
} from "./icons";
import { Button, cx } from "./ui";

/** The language the user speaks: one at a time, from a plain list. */
export function LanguagePicker({ className }: { className?: string }) {
	const language = useDemoSelect((s) => s.languages[0] ?? s.language) ?? "hi";
	return (
		<label className={cx("relative", className)}>
			<span className="sr-only">Language you speak</span>
			<select
				value={language}
				onChange={(e) => setLanguages([e.target.value as Language])}
				className="h-9 appearance-none whitespace-nowrap rounded-full bg-fill pl-3.5 pr-8 text-[13px] font-medium text-ink outline-offset-2 hover:brightness-[0.97] dark:hover:brightness-125"
			>
				{OFFERED_LANGUAGES.map((l) => (
					<option key={l} value={l} lang={l}>
						{LANGUAGE_LABEL[l]}
					</option>
				))}
			</select>
			<IconChevronDown
				aria-hidden
				className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-muted"
			/>
		</label>
	);
}

/** Settings: appearance and Reset demo, in one small menu. */
export function SettingsMenu() {
	const [open, setOpen] = useState(false);
	const [confirming, setConfirming] = useState(false);
	const [theme, setTheme] = useState<Theme>("light");
	const [done, setDone] = useState(false);
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (open) setTheme(currentTheme());
		else setConfirming(false);
	}, [open]);

	// Close on a click outside or Escape.
	useEffect(() => {
		if (!open) return;
		const onDown = (e: MouseEvent) => {
			if (ref.current && !ref.current.contains(e.target as Node))
				setOpen(false);
		};
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
		document.addEventListener("mousedown", onDown);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("mousedown", onDown);
			document.removeEventListener("keydown", onKey);
		};
	}, [open]);

	useEffect(() => {
		if (!done) return;
		const id = window.setTimeout(() => setDone(false), 2400);
		return () => window.clearTimeout(id);
	}, [done]);

	const choose = (t: Theme) => {
		applyTheme(t);
		setTheme(t);
	};

	return (
		<div className="relative" ref={ref}>
			<button
				type="button"
				onClick={() => setOpen((o) => !o)}
				aria-expanded={open}
				aria-haspopup="dialog"
				aria-label="Settings"
				title="Settings"
				className="grid size-9 place-items-center rounded-full text-muted hover:bg-fill hover:text-ink"
			>
				<IconEllipsis className="size-5" />
			</button>
			<AnimatePresence>
				{open && (
					<motion.div
						role="dialog"
						aria-label="Settings"
						initial={{ opacity: 0, y: -4, scale: 0.98 }}
						animate={{ opacity: 1, y: 0, scale: 1 }}
						exit={{ opacity: 0, y: -4, scale: 0.98 }}
						transition={{ type: "spring", bounce: 0, duration: 0.22 }}
						className="absolute right-0 top-11 z-40 w-72 origin-top-right rounded-2xl bg-raised p-2 shadow-[0_12px_40px_rgba(0,0,0,0.16)] ring-1 ring-black/[0.06] dark:ring-white/10"
					>
						{confirming ? (
							<div className="p-2">
								<p className="text-sm font-semibold">Start the demo again?</p>
								<p className="mt-1 text-[13px] leading-snug text-muted">
									The sample tenders and profile come back, and the activity log
									is cleared.
								</p>
								<div className="mt-3 flex justify-end gap-2">
									<Button size="sm" onClick={() => setConfirming(false)}>
										Cancel
									</Button>
									<Button
										size="sm"
										variant="primary"
										onClick={() => {
											stopSpeaking();
											resetDemo();
											resetContext();
											clearMessages();
											setOpen(false);
											setDone(true);
										}}
									>
										Reset
									</Button>
								</div>
							</div>
						) : (
							<>
								<p className="px-2 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
									Appearance
								</p>
								<div className="grid grid-cols-2 gap-1 rounded-xl bg-fill p-1">
									{(["light", "dark"] as const).map((t) => (
										<button
											key={t}
											type="button"
											onClick={() => choose(t)}
											aria-pressed={theme === t}
											className={cx(
												"flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[13px] font-medium",
												theme === t
													? "bg-card text-ink shadow-sm"
													: "text-muted hover:text-ink",
											)}
										>
											{t === "light" ? (
												<IconSun className="size-4" />
											) : (
												<IconMoon className="size-4" />
											)}
											{t === "light" ? "Light" : "Dark"}
										</button>
									))}
								</div>
								<div className="my-2 h-px bg-border" />
								<Link
									href="/voice"
									onClick={() => setOpen(false)}
									className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-fill"
								>
									<IconSpeaker className="size-4 text-muted" />
									Voice providers
								</Link>
								<button
									type="button"
									onClick={() => setConfirming(true)}
									className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm hover:bg-fill"
								>
									<IconReset className="size-4 text-muted" />
									Reset demo
								</button>
							</>
						)}
					</motion.div>
				)}
			</AnimatePresence>
			<span role="status" className="sr-only">
				{done ? "Demo reset" : ""}
			</span>
		</div>
	);
}

export function TopBarControls() {
	return (
		<>
			<LanguagePicker />
			<SettingsMenu />
		</>
	);
}
