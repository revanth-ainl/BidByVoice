"use client";
// The one mic button (F1, F17): four states, each with words and its own look. Space bar works like a tap.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect } from "react";
import { LANGUAGE_LABEL, type Language } from "@/domain/types";
import { type MicState, toggle, useVoice } from "@/speech/voice";
import { IconMic, IconSpeaker, IconStop } from "../icons";
import { cx } from "../ui";

const LABEL: Record<MicState, string> = {
	ready: "Tap and speak",
	listening: "Listening…",
	understanding: "Understanding…",
	speaking: "Speaking · tap to interrupt",
};

const ARIA: Record<MicState, string> = {
	ready: "Start speaking",
	listening: "Stop listening",
	understanding: "Understanding what you said",
	speaking: "Stop speaking and listen",
};

function Bars({ active }: { active: boolean }) {
	const reduce = useReducedMotion();
	return (
		<span className="flex h-6 items-center gap-[3px]" aria-hidden>
			{Array.from({ length: 9 }, (_, i) => (
				<motion.span
					// biome-ignore lint/suspicious/noArrayIndexKey: decorative bars
					key={i}
					className="w-[3px] rounded-full bg-current"
					initial={{ height: 4 }}
					animate={
						active && !reduce
							? { height: [4, 8 + ((i * 5) % 14), 4] }
							: { height: 4 }
					}
					transition={{
						duration: 0.8,
						repeat: active ? Number.POSITIVE_INFINITY : 0,
						delay: (i % 5) * 0.09,
					}}
				/>
			))}
		</span>
	);
}

export function MicButton({
	language,
	disabled,
}: {
	language: Language;
	disabled?: boolean;
}) {
	const { state, interim } = useVoice();
	const reduce = useReducedMotion();

	// Space bar = the mic, unless typing in a field.
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.code !== "Space" || e.repeat || disabled) return;
			const el = document.activeElement as HTMLElement | null;
			if (
				el &&
				(el.tagName === "INPUT" ||
					el.tagName === "TEXTAREA" ||
					el.tagName === "SELECT" ||
					el.tagName === "BUTTON" ||
					el.isContentEditable)
			)
				return;
			e.preventDefault();
			toggle(language);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [language, disabled]);

	const listening = state === "listening";
	const speaking = state === "speaking";
	const busy = state === "understanding";

	return (
		<div className="flex items-center gap-3">
			<div className="relative grid size-14 shrink-0 place-items-center">
				{/* Pulse rings while listening */}
				<AnimatePresence>
					{listening &&
						!reduce &&
						[0, 1].map((r) => (
							<motion.span
								key={r}
								className="absolute inset-1 rounded-full bg-voice-solid/25"
								initial={{ scale: 0.8, opacity: 0.6 }}
								animate={{ scale: 1.5, opacity: 0 }}
								exit={{ opacity: 0 }}
								transition={{
									duration: 1.6,
									repeat: Number.POSITIVE_INFINITY,
									delay: r * 0.8,
									ease: "easeOut",
								}}
							/>
						))}
				</AnimatePresence>
				<motion.button
					type="button"
					onClick={() => toggle(language)}
					disabled={disabled || busy}
					aria-label={`${ARIA[state]} (${LANGUAGE_LABEL[language]})`}
					aria-pressed={listening}
					whileTap={{ scale: 0.94 }}
					animate={{ scale: listening ? 1.05 : 1 }}
					transition={{ type: "spring", stiffness: 400, damping: 22 }}
					className={cx(
						"relative grid size-12 place-items-center rounded-full text-white shadow-[0_4px_14px_rgba(0,113,227,0.35)] outline-offset-4 transition-colors disabled:opacity-60",
						listening && "bg-voice-solid shadow-voice-solid/40",
						speaking && "bg-voice-solid/90",
						busy && "bg-voice-solid/80",
						state === "ready" && "bg-voice-solid shadow-voice-solid/30",
					)}
				>
					{listening ? (
						<IconStop className="size-5" />
					) : speaking ? (
						<IconSpeaker className="size-6" />
					) : busy ? (
						<span
							className="size-5 rounded-full border-[2.5px] border-white/40 border-t-white motion-safe:animate-spin"
							aria-hidden
						/>
					) : (
						<IconMic className="size-6" />
					)}
				</motion.button>
			</div>

			<div className="min-w-0 flex-1">
				<p
					className={cx(
						"flex items-center gap-2 text-[15px] font-semibold",
						listening || speaking ? "text-voice" : "text-ink",
					)}
					aria-live="polite"
				>
					{(listening || speaking) && <Bars active />}
					{LABEL[state]}
				</p>
				{/* Live transcript, or the hint when idle */}
				<AnimatePresence mode="wait" initial={false}>
					{(listening || busy) && interim ? (
						<motion.p
							key="heard"
							initial={{ opacity: 0, y: 3 }}
							animate={{ opacity: 1, y: 0 }}
							exit={{ opacity: 0 }}
							className="mt-0.5 truncate text-sm font-medium"
							lang={language}
						>
							“{interim}”
						</motion.p>
					) : (
						<motion.p
							key="hint"
							initial={{ opacity: 0 }}
							animate={{ opacity: 1 }}
							exit={{ opacity: 0 }}
							className="mt-0.5 text-xs text-muted"
						>
							{LANGUAGE_LABEL[language]}
							<span className="hidden sm:inline">
								{" "}
								· or press the space bar
							</span>
						</motion.p>
					)}
				</AnimatePresence>
			</div>
		</div>
	);
}
