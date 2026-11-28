"use client";
// The mic (F1, F17): a round button with four states, each with words and its own look, and a status line
// with the live transcript. The space bar works like a tap.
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

/** Space bar = the mic, unless typing in a field. */
function useSpaceToTalk(language: Language, disabled?: boolean) {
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
}

/** The round mic button at the end of the composer. */
export function MicToggle({
	language,
	disabled,
}: {
	language: Language;
	disabled?: boolean;
}) {
	const { state, live } = useVoice();
	const reduce = useReducedMotion();
	useSpaceToTalk(language, disabled);
	const listening = state === "listening";
	const speaking = state === "speaking";
	const busy = state === "understanding";

	return (
		<div className="relative grid size-11 shrink-0 place-items-center">
			<AnimatePresence>
				{listening &&
					!reduce &&
					[0, 1].map((r) => (
						<motion.span
							key={r}
							className="absolute inset-0.5 rounded-full bg-voice-solid/25"
							initial={{ scale: 0.85, opacity: 0.6 }}
							animate={{ scale: 1.55, opacity: 0 }}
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
				aria-label={
					live
						? "End the Live conversation"
						: `${ARIA[state]} (${LANGUAGE_LABEL[language]})`
				}
				aria-pressed={listening}
				title={`${LABEL[state]} · space bar`}
				whileTap={{ scale: 0.92 }}
				transition={{ type: "spring", stiffness: 400, damping: 22 }}
				className={cx(
					"relative grid size-10 place-items-center rounded-full text-white outline-offset-4 transition-colors disabled:opacity-60",
					listening || live
						? "bg-danger"
						: "bg-voice-solid hover:brightness-110",
				)}
			>
				{listening || live ? (
					<IconStop className="size-4" />
				) : speaking ? (
					<IconSpeaker className="size-5" />
				) : busy ? (
					<span
						className="size-4 rounded-full border-2 border-white/40 border-t-white motion-safe:animate-spin"
						aria-hidden
					/>
				) : (
					<IconMic className="size-5" />
				)}
			</motion.button>
		</div>
	);
}

/** While the mic is busy: what it is doing, with the words heard so far (a live transcript). */
export function MicStatus({ language }: { language: Language }) {
	const { state, interim, live } = useVoice();
	const listening = state === "listening";
	const speaking = state === "speaking";
	return (
		<div className="min-w-0 flex-1 px-1" aria-live="polite">
			<p className="flex items-center gap-2 text-[15px] font-medium text-voice">
				{(listening || speaking) && <Bars active />}
				{live ? `Live · ${LABEL[state]}` : LABEL[state]}
			</p>
			{interim && state !== "speaking" && (
				<p className="truncate text-[13px] text-ink" lang={language}>
					“{interim}”
				</p>
			)}
		</div>
	);
}
