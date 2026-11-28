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
		<div className="overflow-hidden rounded-[32px] bg-card text-left shadow-[0_30px_80px_-20px_rgba(0,0,0,0.25)] ring-1 ring-black/[0.06] dark:ring-white/[0.1]">
			<div className="flex items-center justify-between px-5 pb-3 pt-4">
				<span className="text-[17px] font-semibold">Talk</span>
				<span className="text-[13px] text-muted">हिंदी + English</span>
			</div>

			<ol
				className="flex h-[22rem] flex-col justify-end gap-2 overflow-hidden px-4 [mask-image:linear-gradient(to_bottom,transparent,black_3rem)]"
				aria-label="Sample conversation"
			>
				<AnimatePresence initial={false}>
					{visible.map((line, i) => (
						<motion.li
							// The script is fixed, so the position is a stable key.
							// biome-ignore lint/suspicious/noArrayIndexKey: fixed script
							key={i}
							layout={!reduce}
							initial={reduce ? false : { opacity: 0, y: 10 }}
							animate={{ opacity: 1, y: 0 }}
							transition={{ type: "spring", bounce: 0, duration: 0.4 }}
							className={cx(
								"max-w-[82%] rounded-[20px] px-3.5 py-2 text-[15px] leading-snug",
								line.who === "you"
									? "ml-auto bg-voice-solid text-white"
									: "bg-fill text-ink",
							)}
						>
							{line.who === "confirm" && (
								<span className="mb-0.5 flex items-center gap-1 text-[12px] font-medium text-muted">
									<IconCheck className="size-3" /> Waiting for your yes
								</span>
							)}
							{line.text}
						</motion.li>
					))}
				</AnimatePresence>
			</ol>

			<div className="mt-4 flex flex-col items-center gap-2 border-t border-border py-4">
				<span
					className="relative grid size-12 place-items-center rounded-full bg-voice-solid text-white"
					aria-hidden
				>
					{listening && (
						<span className="absolute inset-0 rounded-full bg-voice-solid/30 motion-safe:animate-ping" />
					)}
					<IconMic className="relative size-5" />
				</span>
				<span className="text-[12px] text-muted">
					{listening ? "Listening…" : "Tap and speak"}
				</span>
			</div>
		</div>
	);
}
