"use client";
// The homepage's sample conversation: messages appear one by one, as they would in Talk.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { IconCheck, IconMic } from "../icons";
import { cx } from "../ui";

type Line =
	| { who: "you"; text: string }
	| { who: "app"; text: string }
	| { who: "confirm"; text: string };

const SCRIPT: Line[] = [
	{ who: "you", text: "Aaj ka bid haal batao." },
	{
		who: "app",
		text: "3 naye matched tender hain. Sabse jaldi: GHMC ka CCTV tender, 2 din baaki, 86% match.",
	},
	{ who: "you", text: "Doosra wala match kyun hai?" },
	{
		who: "app",
		text: "Networking aapka kaam hai, value 1 crore 20 lakh aapki range mein, Telangana mein hai. EMD 2 lakh 40 hazaar.",
	},
	{ who: "you", text: "Isko rakh lo." },
	{
		who: "confirm",
		text: "TGTS networking tender ko 'Our tenders' mein rakhoon? Haan ya nahi?",
	},
	{ who: "you", text: "Haan." },
	{ who: "app", text: "Rakh liya. Activity log mein likh diya." },
];

const STEP_MS = 1900;

export function VoiceDemo() {
	const reduce = useReducedMotion();
	// Start part-way through, so the panel never opens empty.
	const START = 4;
	const [shown, setShown] = useState(reduce ? SCRIPT.length : START);

	useEffect(() => {
		if (reduce) {
			setShown(SCRIPT.length);
			return;
		}
		const id = window.setInterval(() => {
			setShown((n) => (n >= SCRIPT.length + 2 ? START : n + 1));
		}, STEP_MS);
		return () => window.clearInterval(id);
	}, [reduce]);

	const visible = SCRIPT.slice(0, Math.min(shown, SCRIPT.length));
	const listening =
		!reduce && shown < SCRIPT.length && SCRIPT[shown]?.who === "you";

	return (
		<div className="relative rounded-3xl border border-border bg-card p-4 shadow-xl shadow-black/5 sm:p-5">
			<div className="flex items-center justify-between border-b border-border pb-3">
				<div className="flex items-center gap-2 text-sm font-medium">
					<span className="size-2 rounded-full bg-success" aria-hidden />
					Talk
				</div>
				<span className="rounded-full bg-voice-soft px-2.5 py-1 text-xs font-medium text-voice">
					हिंदी + English
				</span>
			</div>

			<ol
				className="mt-4 flex h-[22rem] flex-col justify-end gap-2.5 overflow-hidden"
				aria-label="Sample conversation"
			>
				<AnimatePresence initial={false}>
					{visible.map((line, i) => (
						<motion.li
							// The script is fixed, so the position is a stable key.
							// biome-ignore lint/suspicious/noArrayIndexKey: fixed script
							key={i}
							layout={!reduce}
							initial={reduce ? false : { opacity: 0, y: 12, scale: 0.98 }}
							animate={{ opacity: 1, y: 0, scale: 1 }}
							transition={{ type: "spring", stiffness: 380, damping: 32 }}
							className={cx(
								"max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
								line.who === "you" &&
									"ml-auto rounded-br-md bg-voice-solid text-white",
								line.who === "app" && "rounded-bl-md bg-surface text-ink",
								line.who === "confirm" &&
									"rounded-bl-md border border-voice/40 bg-voice-soft text-ink",
							)}
						>
							{line.who === "confirm" && (
								<span className="mb-1 flex items-center gap-1 text-xs font-semibold text-voice">
									<IconCheck className="size-3.5" /> Waiting for your yes
								</span>
							)}
							{line.text}
						</motion.li>
					))}
				</AnimatePresence>
			</ol>

			<div className="mt-4 flex items-center gap-3 border-t border-border pt-4">
				<span
					className={cx(
						"relative grid size-12 place-items-center rounded-full text-white",
						"bg-voice-solid",
					)}
					aria-hidden
				>
					{listening && (
						<span className="absolute inset-0 rounded-full bg-voice-solid/40 motion-safe:animate-ping" />
					)}
					<IconMic className="relative size-5" />
				</span>
				<div className="flex flex-1 items-end gap-1" aria-hidden>
					{Array.from({ length: 22 }, (_, i) => (
						<motion.span
							// biome-ignore lint/suspicious/noArrayIndexKey: decorative bars
							key={i}
							className="w-1 rounded-full bg-voice/60"
							animate={
								listening
									? { height: [6, 10 + ((i * 7) % 18), 6] }
									: { height: 4 }
							}
							transition={{
								duration: 0.9,
								repeat: listening ? Number.POSITIVE_INFINITY : 0,
								delay: (i % 6) * 0.08,
							}}
							style={{ height: 4 }}
						/>
					))}
				</div>
				<span className="text-xs text-muted">
					{listening ? "Listening…" : "Tap and speak"}
				</span>
			</div>
		</div>
	);
}
