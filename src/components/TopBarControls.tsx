"use client";
// Top bar controls in the app: the language choice and Reset demo (with a confirmation).
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { resetContext } from "@/conversation/engine";
import { clearMessages } from "@/conversation/messages";
import { LANGUAGE_LABEL, type Language } from "@/domain/types";
import { stopSpeaking } from "@/speech/voice";
import { resetDemo, setLanguage, useDemoSelect } from "@/state/store";
import { IconReset } from "./icons";
import { Button, cx } from "./ui";

const LANGS: Language[] = ["hi", "te", "en"];

export function LanguagePicker({ className }: { className?: string }) {
	const language = useDemoSelect((s) => s.language);
	return (
		<label className={cx("relative", className)}>
			<span className="sr-only">Language you speak</span>
			<select
				value={language ?? "hi"}
				onChange={(e) => setLanguage(e.target.value as Language)}
				className="h-10 appearance-none rounded-xl border border-border bg-card pl-3 pr-8 text-sm font-medium text-ink hover:bg-surface"
			>
				{LANGS.map((l) => (
					<option key={l} value={l} lang={l}>
						{LANGUAGE_LABEL[l]}
					</option>
				))}
			</select>
			<span
				aria-hidden
				className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted"
			>
				▾
			</span>
		</label>
	);
}

export function ResetDemo() {
	const [open, setOpen] = useState(false);
	const [done, setDone] = useState(false);
	const cancelRef = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		if (open) cancelRef.current?.focus();
	}, [open]);

	useEffect(() => {
		if (!done) return;
		const id = window.setTimeout(() => setDone(false), 2400);
		return () => window.clearTimeout(id);
	}, [done]);

	return (
		<div className="relative">
			<Button
				variant="ghost"
				size="md"
				onClick={() => setOpen((o) => !o)}
				aria-expanded={open}
				aria-haspopup="dialog"
				className="text-muted"
				title="Reset demo"
			>
				<IconReset className="size-4" />
				<span className="hidden lg:inline">Reset demo</span>
			</Button>
			<AnimatePresence>
				{open && (
					<motion.div
						role="dialog"
						aria-label="Reset demo"
						initial={{ opacity: 0, y: -6, scale: 0.98 }}
						animate={{ opacity: 1, y: 0, scale: 1 }}
						exit={{ opacity: 0, y: -6, scale: 0.98 }}
						transition={{ duration: 0.16 }}
						className="absolute right-0 top-12 z-40 w-72 rounded-2xl border border-border bg-raised p-4 shadow-xl"
						onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
					>
						<p className="font-medium">Start the demo again?</p>
						<p className="mt-1 text-sm text-muted">
							The sample tenders and profile come back, and the activity log is
							cleared.
						</p>
						<div className="mt-4 flex justify-end gap-2">
							<Button
								ref={cancelRef}
								variant="outline"
								size="sm"
								onClick={() => setOpen(false)}
							>
								Cancel
							</Button>
							<Button
								variant="primary"
								size="sm"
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
			<ResetDemo />
		</>
	);
}
