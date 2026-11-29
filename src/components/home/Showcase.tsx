"use client";
// "Inside BidByVoice": four real panels from the app, turning by themselves, each built from the same
// components and sample data the app uses, so what the homepage shows is what Talk does. Hover or focus
// pauses the turning; with reduced motion it stays put and the tabs choose the panel.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { eligibility } from "@/domain/eligibility";
import { inrShort } from "@/domain/format";
import {
	SAMPLE_CREDENTIALS,
	SAMPLE_PROFILE,
	sampleRequests,
	sampleTenders,
} from "@/domain/sample";
import { scoreAll } from "@/domain/scoring";
import { PIPELINE, todayFigures } from "@/domain/today";
import {
	IconCheck,
	IconChevronRight,
	IconMic,
	IconShield,
	IconX,
} from "../icons";
import { LogoMark } from "../Logo";
import { TenderList } from "../talk/TalkView";
import { PQ_FIX, PQ_LABEL, pqDetail } from "../tenders/pq";
import { cx } from "../ui";

const TURN_MS = 5200;

function You({ children }: { children: ReactNode }) {
	return (
		<p className="ml-auto flex w-fit max-w-[85%] items-center gap-2 rounded-[18px] bg-fill px-3.5 py-2 text-[15px]">
			<IconMic className="size-3.5 shrink-0 text-voice" />
			<span lang="hi">{children}</span>
		</p>
	);
}

function App({ children }: { children: ReactNode }) {
	return (
		<div className="flex gap-3">
			<LogoMark size={24} className="mt-0.5 shrink-0" />
			<div className="min-w-0 flex-1 space-y-3 text-[15px] leading-relaxed">
				{children}
			</div>
		</div>
	);
}

function useSample() {
	return useMemo(() => {
		const scored = scoreAll(sampleTenders(), SAMPLE_PROFILE);
		const f = todayFigures(scored, sampleRequests());
		const matched = scored
			.filter(
				(t) =>
					t.band === "matched" && (t.status === "new" || t.status === "seen"),
			)
			.slice(0, 3);
		// A tender with one gap shows the check best: what is met, and what closes the gap.
		const checked =
			scored
				.filter((t) => t.band === "matched")
				.map((t) => ({ t, e: eligibility(t, SAMPLE_CREDENTIALS) }))
				.find(({ e }) => e.gaps.length === 1) ?? null;
		return { f, matched, checked, go: matched[0] ?? null };
	}, []);
}

export function Showcase() {
	const reduce = useReducedMotion();
	const { f, matched, checked, go } = useSample();
	const [i, setI] = useState(0);
	const [paused, setPaused] = useState(false);

	const panels: Array<{ key: string; label: string; body: ReactNode }> = [
		{
			key: "today",
			label: "Today at a glance",
			body: (
				<div className="space-y-4">
					<div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
						{[
							["New matches", String(f.newMatches)],
							["Closing in 3 days", String(f.closingSoon.length)],
							["Waiting for you", String(f.waiting)],
							["Running bids", String(f.running)],
							[
								"EMD due back",
								f.emdDue.count ? inrShort(f.emdDue.amount) : "None",
							],
							["Value in play", inrShort(f.valueInPlay)],
						].map(([label, value]) => (
							<div
								key={label}
								className="rounded-2xl bg-card p-3.5 ring-1 ring-black/[0.06] dark:ring-white/[0.08]"
							>
								<span className="block text-[12px] text-muted">{label}</span>
								<span className="mt-0.5 block text-[22px] font-semibold tabular-nums">
									{value}
								</span>
							</div>
						))}
					</div>
					<ol className="flex overflow-hidden rounded-2xl bg-card ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
						{PIPELINE.map((p, n) => (
							<li key={p.stage} className="flex flex-1 items-center">
								<span className="flex-1 px-3 py-2.5">
									<span className="block text-[11px] text-muted">
										{p.label}
									</span>
									<span className="block text-[18px] font-semibold tabular-nums">
										{f.pipeline[p.stage]}
									</span>
								</span>
								{n < PIPELINE.length - 1 && (
									<IconChevronRight
										aria-hidden
										className="size-3.5 shrink-0 text-muted/50"
									/>
								)}
							</li>
						))}
					</ol>
				</div>
			),
		},
		{
			key: "matches",
			label: "Matched tenders",
			body: (
				<div className="space-y-3">
					<You>Naye tender batao</You>
					<App>
						<p lang="hi">
							{matched.length} matched tender, sabse achha match pehle. “Doosra
							wala match kyun hai?” pooch sakte hain.
						</p>
						<TenderList tenders={matched} numberFrom={1} />
					</App>
				</div>
			),
		},
		{
			key: "eligibility",
			label: "Eligibility",
			body: checked ? (
				<div className="space-y-3">
					<You>Kya hum eligible hain?</You>
					<App>
						<p>
							{checked.t.title}:{" "}
							{checked.e.items.length - checked.e.gaps.length} of{" "}
							{checked.e.items.length} met, one gap, and what closes it.
						</p>
						<ul className="divide-y divide-border overflow-hidden rounded-2xl bg-card ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
							{[...checked.e.gaps, ...checked.e.items.filter((x) => x.met)]
								.slice(0, 4)
								.map((x) => (
									<li key={x.key} className="flex gap-3 px-4 py-2.5">
										<span
											className={cx(
												"mt-0.5 grid size-5 shrink-0 place-items-center rounded-full",
												x.met
													? "bg-success-soft text-success"
													: "bg-danger-soft text-danger",
											)}
										>
											{x.met ? (
												<IconCheck className="size-3" strokeWidth={2.4} />
											) : (
												<IconX className="size-3" strokeWidth={2.4} />
											)}
											<span className="sr-only">{x.met ? "Met" : "Gap"}</span>
										</span>
										<span className="min-w-0 flex-1 text-[14px]">
											<span className="font-medium">{PQ_LABEL[x.key]}</span>
											<span className="block text-[12px] text-muted">
												{pqDetail(x.key, x.data)}
											</span>
											{!x.met && PQ_FIX[x.key] && (
												<span className="mt-0.5 block text-[12px]">
													To close it: {PQ_FIX[x.key]}
												</span>
											)}
										</span>
									</li>
								))}
						</ul>
					</App>
				</div>
			) : null,
		},
		{
			key: "yes",
			label: "Your yes first",
			body: (
				<div className="space-y-3">
					<You>Is mein Go karo, margin achha hai</You>
					<App>
						<p lang="hi">
							{go
								? `${go.buyer_short} wala tender, “${go.title}”`
								: "Yeh tender"}
							: Go, wajah “margin achha hai”. Save karoon? Haan ya nahi?
						</p>
						<div className="rounded-2xl bg-card p-3.5 ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
							<p className="flex items-center gap-2 text-[13px] text-muted">
								<IconShield className="size-4 shrink-0" />
								Waiting for your yes. Nothing is saved until then.
							</p>
							<div className="mt-2.5 flex gap-2" aria-hidden>
								<span className="flex-1 rounded-full bg-fill py-2 text-center text-[14px] font-medium">
									Nahi
								</span>
								<span className="flex-1 rounded-full bg-voice-solid py-2 text-center text-[14px] font-medium text-white">
									Haan
								</span>
							</div>
						</div>
					</App>
				</div>
			),
		},
	].filter((p) => p.body !== null);

	const count = panels.length;
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new panel (turned or chosen) restarts the wait
	useEffect(() => {
		if (reduce || paused) return;
		const id = window.setTimeout(() => setI((n) => (n + 1) % count), TURN_MS);
		return () => window.clearTimeout(id);
	}, [i, reduce, paused, count]);

	const current = panels[i % count];

	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: hover only pauses the turning; the tabs work by keyboard
		<div
			className="mx-auto mt-12 max-w-3xl"
			onMouseEnter={() => setPaused(true)}
			onMouseLeave={() => setPaused(false)}
			onFocusCapture={() => setPaused(true)}
			onBlurCapture={() => setPaused(false)}
		>
			<div
				role="tablist"
				aria-label="Inside BidByVoice"
				className="mx-auto flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-full bg-fill p-1 [scrollbar-width:none]"
			>
				{panels.map((p, n) => {
					const on = n === i % count;
					return (
						<button
							key={p.key}
							type="button"
							role="tab"
							aria-selected={on}
							aria-controls="showcase-panel"
							onClick={() => setI(n)}
							className={cx(
								"relative shrink-0 overflow-hidden rounded-full px-3.5 py-1.5 text-[13px] font-medium",
								on
									? "bg-card text-ink shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
									: "text-muted hover:text-ink",
							)}
						>
							{p.label}
							{on && !reduce && !paused && (
								<motion.span
									key={`bar-${i}`}
									aria-hidden
									className="absolute inset-x-3 bottom-0.5 h-0.5 origin-left rounded-full bg-voice-solid/60"
									initial={{ scaleX: 0 }}
									animate={{ scaleX: 1 }}
									transition={{ duration: TURN_MS / 1000, ease: "linear" }}
								/>
							)}
						</button>
					);
				})}
			</div>

			<div
				id="showcase-panel"
				role="tabpanel"
				aria-label={current.label}
				className="relative mt-6 flex min-h-[27rem] flex-col justify-center overflow-hidden rounded-[32px] bg-background p-5 text-left ring-1 ring-black/[0.06] sm:p-7 dark:ring-white/[0.08]"
			>
				<AnimatePresence mode="wait" initial={false}>
					<motion.div
						key={current.key}
						initial={reduce ? false : { opacity: 0, y: 10 }}
						animate={{ opacity: 1, y: 0 }}
						exit={reduce ? undefined : { opacity: 0, y: -10 }}
						transition={{ type: "spring", bounce: 0, duration: 0.45 }}
					>
						{current.body}
					</motion.div>
				</AnimatePresence>
			</div>
			<p className="mt-3 text-center text-[13px] text-muted">
				Real screens from the app, on sample tenders.
			</p>
		</div>
	);
}
