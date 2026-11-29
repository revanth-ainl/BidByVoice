"use client";
// The Talk screen: one calm conversation and one mic. Everything else is one tap away.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { sampleText } from "@/conversation/engine";
import { type Message, useMessages } from "@/conversation/messages";
import { useHasSpoken } from "@/conversation/spoken";
import { runTurn } from "@/conversation/turn";
import { daysLeftText, inrShort, isUrgent } from "@/domain/format";
import { PIPELINE, type PipelineStage, todayFigures } from "@/domain/today";
import {
	LANGUAGE_LABEL,
	type Language,
	type PendingRequest,
	type ScoredTender,
} from "@/domain/types";
import { listenLanguage } from "@/language/detect";
import { FLOW, SAMPLES, type SampleKey } from "@/language/samples";
import {
	afterReply,
	setHandsFree,
	speak,
	stopSpeaking,
	toggle,
	useVoice,
} from "@/speech/voice";
import { getState, useDemo, useDemoSelect, useScored } from "@/state/store";
import {
	IconArrowRight,
	IconChevronRight,
	IconHeadphones,
	IconKeyboard,
	IconMic,
	IconShield,
	IconSidebar,
	IconSpeaker,
	IconStop,
	IconX,
} from "../icons";
import { LogoMark } from "../Logo";
import { PageActions } from "../PageActions";
import { StatusLabel, sourceLine } from "../tenders/parts";
import { Button, cx } from "../ui";
import { DeadlineStrip } from "./DeadlineStrip";
import { MicStatus, MicToggle } from "./MicButton";
import { SpeechNotice } from "./SpeechNotice";

/** The tenders an answer talks about, as one grouped list, numbered to match "pehla / doosra". */
export function TenderList({
	tenders,
	numberFrom,
}: {
	tenders: ScoredTender[];
	numberFrom: number | null;
}) {
	return (
		<ul className="w-full divide-y divide-border overflow-hidden rounded-2xl bg-card ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
			{tenders.map((t, i) => {
				const urgent = isUrgent(t.days_to_close);
				return (
					<li key={t.id}>
						<Link
							href="/tenders"
							className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-fill/60"
						>
							{numberFrom !== null && (
								<span className="grid size-6 shrink-0 place-items-center rounded-full bg-fill text-xs font-semibold text-muted">
									{numberFrom + i}
								</span>
							)}
							<span className="min-w-0 flex-1">
								<span className="line-clamp-2 text-[15px] font-medium leading-snug sm:line-clamp-1">
									{t.title}
								</span>
								<span className="mt-0.5 block text-[13px] text-muted sm:truncate">
									{sourceLine(t, false)} · {inrShort(t.value)} · EMD{" "}
									{inrShort(t.emd)} ·{" "}
									<span
										className={urgent ? "font-medium text-danger" : undefined}
									>
										{daysLeftText(t.days_to_close)}
									</span>
								</span>
							</span>
							<span className="shrink-0 text-right text-[13px] tabular-nums text-muted">
								{t.bid ? (
									<StatusLabel status={t.bid.bid_status} />
								) : (
									`${t.score}%`
								)}
							</span>
							<IconChevronRight className="size-4 shrink-0 text-muted/60" />
						</Link>
					</li>
				);
			})}
		</ul>
	);
}

function Bubble({
	m,
	tenders,
	latest,
	onAnswer,
}: {
	m: Message;
	tenders: ScoredTender[];
	/** Only the latest message keeps its Yes / No and reason buttons. */
	latest: boolean;
	onAnswer: (text: string) => void;
}) {
	const you = m.who === "you";
	const waiting = latest && m.confirm;
	const cards = m.tenders
		.map((id) => tenders.find((t) => t.id === id))
		.filter((t): t is ScoredTender => Boolean(t));
	return (
		<motion.li
			layout="position"
			initial={{ opacity: 0, y: 8 }}
			animate={{ opacity: 1, y: 0 }}
			transition={{ type: "spring", bounce: 0, duration: 0.35 }}
			className={cx("flex gap-3", you && "justify-end")}
		>
			{!you && <LogoMark size={26} className="mt-0.5 shrink-0" />}
			<div
				className={cx(
					"flex min-w-0 flex-col gap-3",
					you ? "max-w-[80%] items-end" : "flex-1 items-start",
				)}
			>
				<div
					className={cx(
						"text-[15px] leading-relaxed text-ink",
						you ? "rounded-[20px] bg-fill px-4 py-2" : "pt-0.5",
					)}
					lang={m.language}
				>
					{m.display ?? m.text}
				</div>
				{!you && (
					<button
						type="button"
						onClick={() => {
							stopSpeaking();
							void speak(m.text, m.language);
						}}
						aria-label="Play this answer again"
						className="-mt-2 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[12px] text-muted hover:bg-fill hover:text-ink"
					>
						<IconSpeaker className="size-3.5" />
						Play again
					</button>
				)}
				{cards.length > 0 && (
					<TenderList tenders={cards} numberFrom={m.numberFrom ?? null} />
				)}
				{waiting && (
					<div className="w-full rounded-2xl bg-card p-4 ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
						<p className="flex items-center gap-2 text-[13px] text-muted">
							<IconShield className="size-4 shrink-0" />
							Waiting for your yes. Nothing is saved until then.
						</p>
						<div className="mt-3 flex gap-2">
							<Button
								size="md"
								className="flex-1"
								onClick={() => onAnswer(sampleText("no", m.language))}
							>
								{sampleText("no", m.language)}
							</Button>
							<Button
								size="md"
								variant="primary"
								className="flex-1"
								onClick={() => onAnswer(sampleText("yes", m.language))}
							>
								{sampleText("yes", m.language)}
							</Button>
						</div>
					</div>
				)}
				{latest && m.choices && m.choices.length > 0 && (
					<div className="flex flex-wrap gap-2">
						{m.choices.map((c) => (
							<Button key={c} size="sm" onClick={() => onAnswer(c)}>
								<span lang={m.language}>{c}</span>
							</Button>
						))}
					</div>
				)}
			</div>
		</motion.li>
	);
}

/** "Today": what is waiting for you and your company profile, opened when wanted. */
function TodayPanel({
	language,
	onAsk,
	onClose,
}: {
	language: Language;
	onAsk: (key: SampleKey) => void;
	onClose: () => void;
}) {
	const demo = useDemo();
	const requests = useDemoSelect((s) => s.requests);
	const pending = (requests ?? []).filter((r) => r.status === "pending");
	if (!demo) return null;
	const p = demo.profile;
	const rows: Array<[string, string]> = [
		["Company", p.company_name],
		["What you do", p.keywords_include.join(", ")],
		["Not for you", p.keywords_exclude.join(", ") || "—"],
		["States", p.states.join(", ")],
		[
			"Value range",
			`${p.value_min !== null ? inrShort(p.value_min) : "—"} – ${p.value_max !== null ? inrShort(p.value_max) : "—"}`,
		],
		["EMD limit", p.emd_max !== null ? inrShort(p.emd_max) : "—"],
	];
	return (
		<aside aria-label="Today" className="space-y-6">
			<div className="flex items-center justify-between">
				<h2 className="text-[17px] font-semibold">Today</h2>
				<button
					type="button"
					onClick={onClose}
					className="grid size-8 place-items-center rounded-full text-muted hover:bg-fill hover:text-ink"
					aria-label="Close Today"
				>
					<IconX className="size-4" />
				</button>
			</div>

			<section>
				<h3 className="px-1 text-[13px] font-medium text-muted">
					Waiting for you
				</h3>
				<div className="mt-1.5 overflow-hidden rounded-2xl bg-card ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
					{pending.length === 0 ? (
						<p className="px-4 py-3 text-sm text-muted">Nothing is waiting.</p>
					) : (
						<ol className="divide-y divide-border">
							{pending.map((r, i) => (
								<li
									key={r.id}
									className="flex gap-3 px-4 py-3 text-sm leading-snug"
									lang={language}
								>
									<span className="mt-px text-muted tabular-nums">{i + 1}</span>
									{r.ask[language]}
								</li>
							))}
						</ol>
					)}
				</div>
				{pending.length > 0 && (
					<button
						type="button"
						onClick={() => onAsk("pending")}
						className="mt-2 px-1 text-[13px] font-medium text-voice hover:underline"
						lang={language}
					>
						Say “{sampleText("pending", language)}”
					</button>
				)}
			</section>

			<section>
				<h3 className="px-1 text-[13px] font-medium text-muted">
					Your profile
				</h3>
				<dl className="mt-1.5 divide-y divide-border overflow-hidden rounded-2xl bg-card text-sm ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
					{rows.map(([k, v]) => (
						<div key={k} className="flex gap-4 px-4 py-2.5">
							<dt className="w-24 shrink-0 text-muted">{k}</dt>
							<dd className="min-w-0 flex-1">{v}</dd>
						</div>
					))}
				</dl>
				<button
					type="button"
					onClick={() => onAsk("profile")}
					className="mt-2 px-1 text-[13px] font-medium text-voice hover:underline"
					lang={language}
				>
					Say “{sampleText("profile", language)}”
				</button>
			</section>

			<p className="flex gap-2 px-1 text-[13px] leading-relaxed text-muted">
				<IconShield className="mt-0.5 size-4 shrink-0" />
				Nothing is saved until you say yes. Your browser turns speech into text;
				BidByVoice keeps only the text, in this browser.
			</p>
		</aside>
	);
}

function greeting(now: Date): string {
	const hour = Number(
		new Intl.DateTimeFormat("en-IN", {
			hour: "numeric",
			hourCycle: "h23",
			timeZone: "Asia/Kolkata",
		}).format(now),
	);
	return hour < 12
		? "Good morning"
		: hour < 17
			? "Good afternoon"
			: "Good evening";
}

/**
 * The big mic at the top of Talk's first screen: what to say, and one tap to say it. On the first visit it
 * also says the browser will ask for the microphone once; after the first spoken sentence, other things to try.
 */
function AskHero({ language }: { language: Language }) {
	const spoken = useHasSpoken();
	const voice = useVoice();
	const reduce = useReducedMotion();
	const listening = voice.state === "listening";
	return (
		<section
			aria-label="Ask by voice"
			className="mt-6 flex flex-col-reverse items-center gap-5 overflow-hidden rounded-3xl bg-voice-soft p-5 text-center sm:flex-row sm:p-6 sm:text-left"
		>
			<div className="min-w-0 flex-1">
				<p className="text-[13px] font-medium text-voice">
					Ask about your bids
				</p>
				<p
					className="mt-1 text-[20px] font-semibold leading-snug sm:text-[22px]"
					lang={language}
				>
					Say “{sampleText("briefing", language)}”
				</p>
				{spoken ? (
					<p className="mt-1.5 text-[14px] text-muted" lang={language}>
						Or “{sampleText("deadlines", language)}” · “
						{sampleText("pending", language)}”
					</p>
				) : (
					<p className="mt-1.5 text-[14px] text-muted">
						Your browser asks for the microphone once. Then talk the way you
						would to a colleague; every change waits for your yes.
					</p>
				)}
			</div>
			<div className="flex shrink-0 flex-col items-center gap-2">
				<div className="relative grid size-24 place-items-center">
					{listening && !reduce && (
						<motion.span
							aria-hidden
							className="absolute inset-0 rounded-full bg-voice-solid/25"
							initial={{ scale: 0.8, opacity: 0.7 }}
							animate={{ scale: 1.35, opacity: 0 }}
							transition={{
								duration: 1.2,
								repeat: Number.POSITIVE_INFINITY,
							}}
						/>
					)}
					<button
						type="button"
						aria-label="Tap and ask"
						aria-pressed={listening}
						onClick={() => toggle(listenLanguage(getState().languages))}
						className="relative grid size-20 place-items-center rounded-full bg-voice-solid text-white shadow-[0_12px_30px_-8px_rgba(0,113,227,0.6)] transition-transform hover:scale-[1.03] active:scale-95"
					>
						{listening ? (
							<IconStop className="size-7" />
						) : (
							<IconMic className="size-9" />
						)}
					</button>
				</div>
				<span className="text-[12px] font-medium text-voice">
					{listening ? "Listening… tap to stop" : "Tap and speak"}
					<span className="hidden md:inline">
						{listening ? "" : " · or press space"}
					</span>
				</span>
			</div>
		</section>
	);
}

/** Your bids from a match to a win: one count per stage, each a question to tap. */
function Pipeline({
	pipeline,
	language,
	onTap,
}: {
	pipeline: Record<PipelineStage, number>;
	language: Language;
	onTap: (k: SampleKey) => void;
}) {
	return (
		<section className="mt-8" aria-label="Your bids, from match to win">
			<h3 className="px-1 text-[13px] font-medium text-muted">
				Your bids, from match to win
			</h3>
			<ol className="mt-1.5 flex overflow-x-auto rounded-2xl bg-card ring-1 ring-black/[0.06] [scrollbar-width:none] dark:ring-white/[0.08]">
				{PIPELINE.map((p, i) => (
					<li key={p.stage} className="flex min-w-[6.5rem] flex-1 items-center">
						<button
							type="button"
							onClick={() => onTap(p.stage === "matched" ? "list" : "status")}
							title={`“${sampleText(p.stage === "matched" ? "list" : "status", language)}”`}
							className="flex-1 px-4 py-3 text-left transition-colors hover:bg-fill/60"
						>
							<span className="block text-[12px] text-muted">{p.label}</span>
							<span
								className={cx(
									"block text-[22px] font-semibold tabular-nums",
									p.stage === "won" && pipeline.won > 0 && "text-success",
								)}
							>
								{pipeline[p.stage]}
							</span>
						</button>
						{i < PIPELINE.length - 1 && (
							<IconChevronRight
								aria-hidden
								className="size-4 shrink-0 text-muted/50"
							/>
						)}
					</li>
				))}
			</ol>
		</section>
	);
}

/** The first screen: the big mic, then today at a glance. Each figure is a question; tapping it asks it. */
function Overview({
	language,
	company,
	tenders,
	requests,
	onTap,
	onAsk,
}: {
	language: Language;
	company: string;
	tenders: ScoredTender[];
	requests: PendingRequest[];
	onTap: (k: SampleKey) => void;
	/** Ask a sentence as if spoken (a day on the deadline strip). */
	onAsk: (text: string) => void;
}) {
	const f = todayFigures(tenders, requests);
	const now = new Date();
	const tiles: Array<{
		label: string;
		value: string;
		note?: string;
		key: SampleKey;
		alert?: boolean;
	}> = [
		{ label: "New matches", value: String(f.newMatches), key: "list" },
		{
			label: "Closing in 3 days",
			value: String(f.closingSoon.length),
			key: "deadlines",
			alert: f.closingSoon.length > 0,
		},
		{ label: "Waiting for you", value: String(f.waiting), key: "pending" },
		{ label: "Running bids", value: String(f.running), key: "status" },
		{
			label: "EMD due back",
			value: f.emdDue.count ? inrShort(f.emdDue.amount) : "None",
			note: f.emdDue.count
				? `${f.emdDue.count} bid${f.emdDue.count === 1 ? "" : "s"}`
				: undefined,
			key: "emd",
		},
		{
			label: "Value in play",
			value: inrShort(f.valueInPlay),
			note: "Matched and running",
			key: "briefing",
		},
	];
	return (
		<div className="pb-6 pt-4">
			<p className="text-[13px] text-muted">
				{new Intl.DateTimeFormat("en-IN", {
					weekday: "long",
					day: "numeric",
					month: "long",
					timeZone: "Asia/Kolkata",
				}).format(now)}
			</p>
			<h2 className="mt-1 text-[26px] font-semibold">{greeting(now)}</h2>
			<p className="mt-1 text-[15px] text-muted">
				Today for {company}. Ask anything by voice, or tap a figure to hear it.
			</p>

			<AskHero language={language} />

			<div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
				{tiles.map((t) => (
					<button
						key={t.label}
						type="button"
						onClick={() => onTap(t.key)}
						className="group rounded-2xl bg-card p-4 text-left ring-1 ring-black/[0.06] transition-shadow hover:shadow-[0_4px_16px_rgba(0,0,0,0.06)] hover:ring-black/[0.1] dark:ring-white/[0.08]"
					>
						<span className="block text-[13px] text-muted">{t.label}</span>
						<span
							className={cx(
								"mt-1 block text-[28px] font-semibold leading-tight tabular-nums",
								t.alert && "text-danger",
							)}
						>
							{t.value}
						</span>
						{t.note && (
							<span className="block text-[12px] text-muted">{t.note}</span>
						)}
						<span
							className="mt-2 line-clamp-2 block text-[12px] leading-snug text-voice"
							lang={language}
						>
							“{sampleText(t.key, language)}”
						</span>
					</button>
				))}
			</div>

			<DeadlineStrip
				tenders={tenders}
				language={language}
				onAsk={onAsk}
				className="mt-8"
			/>

			<Pipeline pipeline={f.pipeline} language={language} onTap={onTap} />

			{f.closingSoon.length > 0 && (
				<section className="mt-8">
					<h3 className="px-1 text-[13px] font-medium text-muted">
						Closing soon
					</h3>
					<div className="mt-1.5">
						<TenderList tenders={f.closingSoon.slice(0, 4)} numberFrom={null} />
					</div>
				</section>
			)}
		</div>
	);
}

export function TalkView() {
	const demo = useDemo();
	const scored = useScored();
	const messages = useMessages();
	const voice = useVoice();
	const requests = useDemoSelect((s) => s.requests);
	const [typed, setTyped] = useState("");
	// Talking is the default; the keyboard opens only when asked for.
	const [keyboard, setKeyboard] = useState(false);
	const [showAll, setShowAll] = useState(false);
	const [today, setToday] = useState(false);
	const endRef = useRef<HTMLDivElement>(null);
	// The language chosen (one at a time), and the one to listen in.
	const language: Language = demo?.language ?? "hi";
	const languages: Language[] = demo?.languages ?? ["hi", "en"];
	const listenIn = listenLanguage(languages);

	// Every turn (spoken, tapped or typed) runs through the one shared path, as on every other screen.
	const handle = runTurn;

	// Keep the newest message in view.
	useEffect(() => {
		if (messages.length)
			endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
	}, [messages.length]);

	const lastApp = useMemo(
		() => [...messages].reverse().find((m) => m.who === "app") ?? null,
		[messages],
	);
	const lastSuggest = lastApp?.suggest.length ? lastApp.suggest : null;
	// While a change waits for yes / no, the card carries the buttons; the dock only says what to answer.
	const waitingYes = Boolean(
		lastApp?.confirm && lastApp.id === messages[messages.length - 1]?.id,
	);
	const suggestions: SampleKey[] = lastSuggest ?? FLOW;
	// "More" reaches every sample sentence, so the whole product works by tapping (F13).
	const everything: SampleKey[] = [
		...new Set<SampleKey>([
			...suggestions,
			...FLOW,
			...(Object.keys(SAMPLES) as SampleKey[]).filter(
				(k) => k !== "yes" && k !== "no",
			),
		]),
	];
	const waitingCount = (requests ?? []).filter(
		(r) => r.status === "pending",
	).length;

	if (!demo || !scored) {
		return (
			<div
				className="mx-auto h-96 max-w-3xl animate-pulse rounded-3xl bg-fill"
				aria-busy="true"
			/>
		);
	}

	const tap = (key: SampleKey) => {
		stopSpeaking();
		void handle(sampleText(key, language), "tapped");
	};
	const shown = showAll ? everything : suggestions.slice(0, 3);

	const micBusy = voice.state !== "ready";

	return (
		<div
			className={cx(
				"mx-auto grid gap-8",
				today ? "max-w-6xl lg:grid-cols-[minmax(0,1fr)_20rem]" : "max-w-3xl",
			)}
		>
			<PageActions>
				<button
					type="button"
					onClick={() => setToday((v) => !v)}
					aria-expanded={today}
					className={cx(
						"inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium",
						today
							? "bg-black/[0.06] text-ink dark:bg-white/10"
							: "text-muted hover:bg-fill hover:text-ink",
					)}
				>
					<IconSidebar className="size-4" />
					Today
					{waitingCount > 0 && (
						<span className="grid min-w-4 place-items-center rounded-full bg-voice-solid px-1 text-[10px] font-semibold text-white">
							{waitingCount}
						</span>
					)}
				</button>
			</PageActions>

			<div className="flex min-h-[calc(100dvh-8rem)] min-w-0 flex-col">
				<SpeechNotice error={voice.error} language={language} />

				{messages.length === 0 ? (
					<Overview
						language={language}
						company={demo.profile.company_name}
						tenders={scored}
						requests={requests ?? []}
						onTap={tap}
						onAsk={(text) => {
							stopSpeaking();
							void handle(text, "tapped");
						}}
					/>
				) : (
					<ol
						className="mt-2 flex flex-col gap-6"
						aria-label="Conversation"
						aria-live="polite"
					>
						<AnimatePresence initial={false}>
							{messages.map((m) => (
								<Bubble
									key={m.id}
									m={m}
									tenders={scored}
									latest={m.id === messages[messages.length - 1]?.id}
									onAnswer={(text) => {
										stopSpeaking();
										void handle(text, "tapped");
									}}
								/>
							))}
						</AnimatePresence>
					</ol>
				)}
				{/* Scroll target: leaves room for the composer that floats over the bottom. */}
				<div ref={endRef} className="h-4 scroll-mb-48" />

				{/* The composer: sentences to tap, then one pill to type or talk (as in ChatGPT and Gemini). */}
				<div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 mt-auto bg-gradient-to-t from-background from-70% to-transparent pb-9 pt-6 md:bottom-0 md:pb-6">
					{waitingYes ? (
						<p className="mb-2 px-2 text-[13px] text-muted" lang={language}>
							Say “{sampleText("yes", language)}” or “
							{sampleText("no", language)}”.
						</p>
					) : (
						<div className="mb-2 flex items-center gap-2">
							<div
								className={cx(
									"flex min-w-0 flex-1 gap-1.5",
									showAll
										? "max-h-40 flex-wrap overflow-y-auto"
										: "overflow-x-auto [scrollbar-width:none]",
								)}
							>
								{shown.map((key) => (
									<button
										key={key}
										type="button"
										onClick={() => tap(key)}
										className="h-8 shrink-0 rounded-full bg-card px-3 text-[13px] text-ink ring-1 ring-black/[0.08] hover:bg-fill dark:ring-white/10"
									>
										<span lang={language}>{sampleText(key, language)}</span>
									</button>
								))}
							</div>
							<button
								type="button"
								onClick={() => setShowAll((v) => !v)}
								aria-expanded={showAll}
								aria-label={showAll ? "Fewer sentences" : "More sentences"}
								className="shrink-0 px-2 text-[13px] font-medium text-voice hover:underline"
							>
								{showAll ? "Less" : "More"}
							</button>
						</div>
					)}

					<form
						className="flex items-center gap-1.5 rounded-full bg-card py-1.5 pl-4 pr-1.5 shadow-[0_8px_30px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.08] focus-within:ring-2 focus-within:ring-focus/50 dark:ring-white/10"
						onSubmit={(e) => {
							e.preventDefault();
							const t = typed;
							setTyped("");
							void handle(t, "typed");
						}}
					>
						{micBusy ? (
							<MicStatus language={language} />
						) : !keyboard ? (
							<p className="min-w-0 flex-1 px-1 leading-tight">
								<span className="block text-[15px] font-medium">
									Tap the mic and speak
								</span>
								<span className="block truncate text-[12px] text-muted">
									{languages.map((l) => LANGUAGE_LABEL[l]).join(" or ")}
								</span>
							</p>
						) : (
							<>
								<label className="sr-only" htmlFor="type-instead">
									Type a sentence
								</label>
								<input
									id="type-instead"
									value={typed}
									onChange={(e) => setTyped(e.target.value)}
									placeholder={`Type in ${languages.map((l) => LANGUAGE_LABEL[l]).join(" or ")}…`}
									className="h-10 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
									data-focus-in-parent
									lang={language}
									autoComplete="off"
									// biome-ignore lint/a11y/noAutofocus: opened on purpose with the keyboard button
									autoFocus
									onKeyDown={(e) => {
										if (e.key === "Escape") {
											setTyped("");
											setKeyboard(false);
										}
									}}
								/>
							</>
						)}
						{keyboard && typed.trim() && !micBusy && (
							<button
								type="submit"
								className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-background"
								aria-label="Send"
							>
								<IconArrowRight className="size-4" />
							</button>
						)}
						<button
							type="button"
							onClick={() => {
								setTyped("");
								setKeyboard((v) => !v);
							}}
							aria-pressed={keyboard}
							aria-label="Type instead"
							title={keyboard ? "Back to talking" : "Type instead"}
							className={cx(
								"grid size-9 shrink-0 place-items-center rounded-full",
								keyboard
									? "bg-voice-soft text-voice"
									: "text-muted hover:bg-fill hover:text-ink",
							)}
						>
							<IconKeyboard className="size-[18px]" />
						</button>
						<button
							type="button"
							role="switch"
							aria-checked={voice.handsFree}
							title="Hands-free: listen after every answer"
							onClick={() => {
								const on = !voice.handsFree;
								setHandsFree(on);
								if (on) afterReply(listenIn);
							}}
							className={cx(
								"inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium",
								voice.handsFree
									? "bg-voice-soft text-voice"
									: "text-muted hover:bg-fill hover:text-ink",
							)}
						>
							<IconHeadphones className="size-[18px]" />
							<span className="max-sm:sr-only">Hands-free</span>
						</button>
						{/* On phones the raised mic in the tab bar, just below, is the mic. */}
						<span className="hidden md:contents">
							<MicToggle language={listenIn} size="lg" />
						</span>
					</form>
					<p className="mt-2 px-2 text-center text-[12px] text-muted">
						{voice.handsFree ? (
							"Hands-free is on: it listens after every answer. Say “ruko” to stop."
						) : keyboard ? (
							"Enter to send · Esc to go back to talking."
						) : (
							<>
								<span className="hidden md:inline">Press space to talk. </span>
								Every change is saved only after your yes.
							</>
						)}
					</p>
				</div>
			</div>

			<AnimatePresence>
				{today && (
					<motion.div
						initial={{ opacity: 0, x: 12 }}
						animate={{ opacity: 1, x: 0 }}
						exit={{ opacity: 0, x: 12 }}
						transition={{ type: "spring", bounce: 0, duration: 0.3 }}
						className="lg:sticky lg:top-28 lg:self-start"
					>
						<TodayPanel
							language={language}
							onAsk={(k) => tap(k)}
							onClose={() => setToday(false)}
						/>
					</motion.div>
				)}
			</AnimatePresence>
		</div>
	);
}
