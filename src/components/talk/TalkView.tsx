"use client";
// The Talk screen: one calm conversation and one mic. Everything else is one tap away.
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { respond, sampleText } from "@/conversation/engine";
import {
	addMessage,
	clearMessages,
	type Message,
	useMessages,
} from "@/conversation/messages";
import { daysLeftText, inrShort, isUrgent } from "@/domain/format";
import {
	type ActivitySource,
	BID_STATUS_LABEL,
	type Language,
	type ScoredTender,
} from "@/domain/types";
import { FLOW, SAMPLES, type SampleKey } from "@/language/samples";
import {
	afterReply,
	done,
	listen,
	loadHandsFree,
	onHeard,
	setHandsFree,
	setRate,
	speak,
	stopSpeaking,
	useVoice,
} from "@/speech/voice";
import { useDemo, useDemoSelect, useScored } from "@/state/store";
import {
	IconArrowRight,
	IconChevronRight,
	IconHeadphones,
	IconKeyboard,
	IconShield,
	IconSidebar,
	IconX,
} from "../icons";
import { LogoMark } from "../Logo";
import { sourceLine } from "../tenders/parts";
import { Button, cx } from "../ui";
import { MicButton } from "./MicButton";
import { SpeechNotice } from "./SpeechNotice";

/** The tenders an answer talks about, as one grouped list, numbered to match "pehla / doosra". */
function TenderList({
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
								{t.bid ? BID_STATUS_LABEL[t.bid.bid_status] : `${t.score}%`}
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
			className={cx("flex flex-col gap-2", you ? "items-end" : "items-start")}
		>
			<div
				className={cx(
					"max-w-[85%] rounded-[20px] px-4 py-2.5 text-[15px] leading-relaxed",
					you
						? "rounded-br-md bg-voice-solid text-white"
						: "rounded-bl-md bg-fill text-ink",
				)}
				lang={m.language}
			>
				{m.display ?? m.text}
			</div>
			{cards.length > 0 && (
				<TenderList tenders={cards} numberFrom={m.numberFrom ?? null} />
			)}
			{waiting && (
				<div className="w-full rounded-2xl bg-card p-4 ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
					<p className="text-[13px] text-muted">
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
				<div className="flex max-w-[85%] flex-wrap gap-2">
					{m.choices.map((c) => (
						<Button key={c} size="sm" onClick={() => onAnswer(c)}>
							<span lang={m.language}>{c}</span>
						</Button>
					))}
				</div>
			)}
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

/** The first screen: what to do, in three short lines, and three sentences to start with. */
function EmptyState({
	language,
	onTap,
}: {
	language: Language;
	onTap: (k: SampleKey) => void;
}) {
	return (
		<div className="flex flex-col items-center py-10 text-center sm:py-16">
			<LogoMark size={56} />
			<h2 className="mt-5 text-[22px] font-semibold">
				Namaste. What would you like to know?
			</h2>
			<p className="mt-2 max-w-sm text-[15px] text-muted">
				Tap the mic and speak, or press the space bar. Every change waits for
				your yes.
			</p>
			<div className="mt-6 flex flex-wrap justify-center gap-2">
				{(["briefing", "list", "pending"] as SampleKey[]).map((k) => (
					<Button key={k} size="md" onClick={() => onTap(k)}>
						<span lang={language}>{sampleText(k, language)}</span>
					</Button>
				))}
			</div>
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
	const [typing, setTyping] = useState(false);
	const [showAll, setShowAll] = useState(false);
	const [today, setToday] = useState(false);
	const endRef = useRef<HTMLDivElement>(null);
	const language: Language = demo?.language ?? "hi";

	const handle = useCallback(
		async (text: string, source: ActivitySource, confidence = 1) => {
			const clean = text.trim();
			if (!clean) return done();
			addMessage({
				who: "you",
				text: clean,
				language,
				source,
				tenders: [],
				suggest: [],
			});
			const { intent, reply } = respond(clean, confidence, source);
			if (intent.type === "stop") {
				setHandsFree(false);
				stopSpeaking();
				return done();
			}
			if (intent.type === "slower") setRate(voice.rate - 0.15);
			if (!reply.text) return done();
			if (reply.reset) clearMessages();
			addMessage({
				who: "app",
				text: reply.text,
				language,
				tenders: reply.tenders,
				suggest: reply.suggest,
				confirm: reply.confirm,
				display: reply.display,
				numberFrom: reply.numberFrom,
				choices: reply.choices,
			});
			if (reply.speak) await speak(reply.text, language);
			else done();
			// A read-back or a question: listen for the answer without another tap (F17), when speaking.
			if (source === "voice" && (reply.confirm || reply.choices.length > 0))
				listen(language);
			// Hands-free: listen for the next sentence after every answer (task 31).
			else afterReply(language);
		},
		[language, voice.rate],
	);

	// Final sentences from the mic come here.
	useEffect(() => {
		onHeard((text, confidence) => {
			void handle(text, "voice", confidence);
		});
		return () => onHeard(null);
	}, [handle]);

	useEffect(() => {
		loadHandsFree();
	}, []);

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

	return (
		<div
			className={cx(
				"mx-auto grid gap-8",
				today ? "max-w-6xl lg:grid-cols-[minmax(0,1fr)_20rem]" : "max-w-3xl",
			)}
		>
			<div className="flex min-h-[calc(100dvh-9rem)] min-w-0 flex-col">
				<div className="flex items-center justify-between gap-4">
					<h1 className="text-[28px] font-semibold">Talk</h1>
					<button
						type="button"
						onClick={() => setToday((v) => !v)}
						aria-expanded={today}
						className={cx(
							"inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-[13px] font-medium",
							today
								? "bg-voice-soft text-voice"
								: "bg-fill text-ink hover:brightness-[0.97] dark:hover:brightness-125",
						)}
					>
						<IconSidebar className="size-4" />
						Today
						{waitingCount > 0 && (
							<span className="grid min-w-5 place-items-center rounded-full bg-voice-solid px-1.5 text-[11px] font-semibold text-white">
								{waitingCount}
							</span>
						)}
					</button>
				</div>

				<div className="mt-4">
					<SpeechNotice error={voice.error} language={language} />
				</div>

				{messages.length === 0 ? (
					<EmptyState language={language} onTap={tap} />
				) : (
					<ol
						className="mt-4 flex flex-col gap-4"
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
				{/* Scroll target: leaves room for the mic dock that floats over the bottom. */}
				<div ref={endRef} className="h-4 scroll-mb-64" />

				{/* The mic dock */}
				<div className="sticky bottom-[5.5rem] z-10 mt-auto md:bottom-6">
					<div className="rounded-[28px] bg-card/90 p-3 shadow-[0_10px_40px_rgba(0,0,0,0.12)] ring-1 ring-black/[0.06] backdrop-blur-xl dark:ring-white/10 sm:p-4">
						<div className="flex items-center gap-2">
							<div className="min-w-0 flex-1">
								<MicButton language={language} />
							</div>
							<button
								type="button"
								role="switch"
								aria-checked={voice.handsFree}
								aria-label="Hands-free"
								title="Hands-free: listen after every answer"
								onClick={() => {
									const on = !voice.handsFree;
									setHandsFree(on);
									if (on) afterReply(language);
								}}
								className={cx(
									"grid size-10 shrink-0 place-items-center rounded-full",
									voice.handsFree
										? "bg-voice-soft text-voice"
										: "text-muted hover:bg-fill hover:text-ink",
								)}
							>
								<IconHeadphones className="size-5" />
							</button>
							<button
								type="button"
								onClick={() => setTyping((v) => !v)}
								aria-expanded={typing}
								aria-label="Type instead"
								title="No microphone? Type instead"
								className={cx(
									"grid size-10 shrink-0 place-items-center rounded-full",
									typing
										? "bg-voice-soft text-voice"
										: "text-muted hover:bg-fill hover:text-ink",
								)}
							>
								<IconKeyboard className="size-5" />
							</button>
						</div>

						{voice.handsFree && (
							<p className="mt-2 px-1 text-[13px] text-voice">
								Hands-free is on: it listens after every answer. Say “ruko” to
								stop.
							</p>
						)}

						{typing && (
							<form
								className="mt-3 flex gap-2"
								onSubmit={(e) => {
									e.preventDefault();
									const t = typed;
									setTyped("");
									void handle(t, "typed");
								}}
							>
								<label className="sr-only" htmlFor="type-instead">
									Type a sentence
								</label>
								<input
									id="type-instead"
									value={typed}
									onChange={(e) => setTyped(e.target.value)}
									placeholder={sampleText("list", language)}
									className="h-10 flex-1 rounded-full bg-fill px-4 text-[15px] placeholder:text-muted"
									lang={language}
								/>
								<button
									type="submit"
									className="grid size-10 place-items-center rounded-full bg-primary text-primary-fg"
									aria-label="Send"
								>
									<IconArrowRight className="size-4" />
								</button>
							</form>
						)}

						{waitingYes ? (
							<p className="mt-3 px-1 text-[13px] text-muted" lang={language}>
								Say “{sampleText("yes", language)}” or “
								{sampleText("no", language)}”.
							</p>
						) : (
							<div className="mt-3 flex items-center gap-2">
								<div
									className={cx(
										"flex min-w-0 flex-1 gap-2",
										showAll
											? "max-h-40 flex-wrap overflow-y-auto"
											: "overflow-x-auto [scrollbar-width:none]",
									)}
								>
									{shown.map((key) => (
										<Button
											key={key}
											size="sm"
											className="shrink-0"
											onClick={() => tap(key)}
										>
											<span lang={language}>{sampleText(key, language)}</span>
										</Button>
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
					</div>
				</div>
			</div>

			<AnimatePresence>
				{today && (
					<motion.div
						initial={{ opacity: 0, x: 12 }}
						animate={{ opacity: 1, x: 0 }}
						exit={{ opacity: 0, x: 12 }}
						transition={{ type: "spring", bounce: 0, duration: 0.3 }}
						className="lg:sticky lg:top-20 lg:self-start"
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
