"use client";
// Top bar controls: the languages spoken (one or two), and one Settings menu (appearance, reset the demo).
// Kept quiet on purpose: the main action on every screen is elsewhere.
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { resetContext } from "@/conversation/engine";
import { clearMessages } from "@/conversation/messages";
import { LANGUAGE_LABEL, type Language } from "@/domain/types";
import { LANGUAGE_ORDER, MAX_LANGUAGES } from "@/language/detect";
import { applyTheme, currentTheme, type Theme } from "@/lib/theme";
import { stopSpeaking } from "@/speech/voice";
import { resetDemo, setLanguages, useDemoSelect } from "@/state/store";
import {
	IconChevronDown,
	IconEllipsis,
	IconGlobe,
	IconMoon,
	IconReset,
	IconSpeaker,
	IconSun,
} from "./icons";
import { Button, cx } from "./ui";

const ENGLISH_NAME: Record<Language, string> = {
	hi: "Hindi",
	te: "Telugu",
	kn: "Kannada",
	en: "",
};

/** Close a popover on a click outside it or on Escape. */
function useDismiss(
	open: boolean,
	ref: React.RefObject<HTMLDivElement | null>,
	close: () => void,
) {
	useEffect(() => {
		if (!open) return;
		const onDown = (e: MouseEvent) => {
			if (ref.current && !ref.current.contains(e.target as Node)) close();
		};
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
		document.addEventListener("mousedown", onDown);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("mousedown", onDown);
			document.removeEventListener("keydown", onKey);
		};
	}, [open, ref, close]);
}

/** The languages the user speaks: one or two, ticked in a small list. English is ticked to start with. */
export function LanguagePicker({ className }: { className?: string }) {
	const chosen = useDemoSelect((s) => s.languages) ?? ["hi", "en"];
	const [open, setOpen] = useState(false);
	const ref = useRef<HTMLDivElement>(null);
	useDismiss(open, ref, () => setOpen(false));
	const full = chosen.length >= MAX_LANGUAGES;
	const names = chosen.map((l) => LANGUAGE_LABEL[l]);

	return (
		<div ref={ref} className={cx("relative", className)}>
			<button
				type="button"
				onClick={() => setOpen((v) => !v)}
				aria-haspopup="dialog"
				aria-expanded={open}
				aria-label={`Languages you speak: ${names.join(" and ")}`}
				className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-fill pl-3 pr-2.5 text-[13px] font-medium text-ink hover:brightness-[0.97] dark:hover:brightness-125"
			>
				<IconGlobe className="size-4 text-muted" />
				{names.join(" · ")}
				<IconChevronDown className="size-3.5 text-muted" />
			</button>
			<AnimatePresence>
				{open && (
					<motion.div
						role="dialog"
						aria-label="Languages you speak"
						initial={{ opacity: 0, y: -4, scale: 0.98 }}
						animate={{ opacity: 1, y: 0, scale: 1 }}
						exit={{ opacity: 0, y: -4, scale: 0.98 }}
						transition={{ duration: 0.14 }}
						className="absolute right-0 top-11 z-40 w-64 origin-top-right rounded-2xl bg-raised p-2 shadow-[0_12px_40px_rgba(0,0,0,0.16)] ring-1 ring-black/[0.08] dark:ring-white/10"
					>
						<p className="px-2 pb-2 pt-1 text-[12px] leading-snug text-muted">
							Pick one or two. Speak either one; the answer comes in the one you
							used.
						</p>
						<fieldset>
							<legend className="sr-only">Languages you speak</legend>
							{LANGUAGE_ORDER.map((l) => {
								const on = chosen.includes(l);
								const locked = on ? chosen.length === 1 : full;
								return (
									<label
										key={l}
										className={cx(
											"flex h-10 items-center gap-3 rounded-lg px-2",
											locked ? "opacity-45" : "cursor-pointer hover:bg-fill",
										)}
									>
										<input
											type="checkbox"
											checked={on}
											disabled={locked}
											onChange={() =>
												setLanguages(
													on ? chosen.filter((x) => x !== l) : [...chosen, l],
												)
											}
											className="size-4 accent-voice-solid"
										/>
										<span lang={l} className="flex-1 text-[14px]">
											{LANGUAGE_LABEL[l]}
										</span>
										{ENGLISH_NAME[l] && (
											<span className="text-[12px] text-muted">
												{ENGLISH_NAME[l]}
											</span>
										)}
									</label>
								);
							})}
						</fieldset>
						<p
							className="px-2 pb-1 pt-2 text-[12px] text-muted"
							aria-live="polite"
						>
							{full
								? "Two chosen. Untick one to pick another."
								: "One chosen. You can add one more."}
						</p>
					</motion.div>
				)}
			</AnimatePresence>
		</div>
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
