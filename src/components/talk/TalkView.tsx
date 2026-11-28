"use client";
// The Talk screen: the mic, the conversation, the tenders it talks about, sample sentences, the guide.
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
import { inrShort } from "@/domain/format";
import type { ActivitySource, Language, ScoredTender } from "@/domain/types";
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
import { closeGuide, useDemo, useDemoSelect, useScored } from "@/state/store";
import {
	IconArrowRight,
	IconCheck,
	IconQuestion,
	IconShield,
	IconX,
} from "../icons";
import { LogoMark } from "../Logo";
import {
	BandChip,
	BidChip,
	ClosesCell,
	MatchBar,
	sourceLine,
} from "../tenders/parts";
import { Card, cx } from "../ui";
import { MicButton } from "./MicButton";
import { SpeechNotice } from "./SpeechNotice";

function TenderCard({ t, n }: { t: ScoredTender; n: number | null }) {
	return (
		<Link
			href="/tenders"
			className="group flex flex-col gap-2 rounded-xl border border-border bg-card p-3 text-sm transition-colors hover:border-voice/50"
		>
			<span className="flex items-center gap-2">
				{n !== null && (
					<span className="grid size-6 shrink-0 place-items-center rounded-full bg-voice-soft text-xs font-semibold text-voice">
						{n}
					</span>
				)}
				<MatchBar score={t.score} band={t.band} />
				<span className="ml-auto">
					{t.bid ? <BidChip t={t} /> : <BandChip band={t.band} />}
				</span>
			</span>
			<span>
				<span className="line-clamp-2 font-medium leading-snug group-hover:text-voice">
					{t.title}
				</span>
				<span className="mt-0.5 block text-xs text-muted">
					{sourceLine(t, false)}
				</span>
			</span>
			<span className="mt-auto grid grid-cols-3 gap-2 border-t border-border pt-2 text-xs">
				<span className="flex flex-col">
					<span className="text-muted">Value</span>
					<span className="font-medium tabular-nums">{inrShort(t.value)}</span>
				</span>
				<span className="flex flex-col">
					<span className="text-muted">EMD</span>
					<span className="font-medium tabular-nums">{inrShort(t.emd)}</span>
				</span>
				<span className="flex flex-col">
					<span className="text-muted">Closes</span>
					<ClosesCell t={t} />
				</span>
			</span>
		</Link>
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
			layout
			initial={{ opacity: 0, y: 10, scale: 0.98 }}
			animate={{ opacity: 1, y: 0, scale: 1 }}
			transition={{ type: "spring", stiffness: 380, damping: 32 }}
			className={cx("flex flex-col gap-2", you ? "items-end" : "items-start")}
		>
			<div
				className={cx(
					"max-w-[88%] rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed",
					you
						? "rounded-br-md bg-voice-solid text-white"
						: waiting
							? "rounded-bl-md bg-voice-soft text-ink ring-2 ring-voice/50"
							: "rounded-bl-md bg-card text-ink ring-1 ring-border",
				)}
				lang={m.language}
			>
				{waiting && (
					<span className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-voice">
						<IconCheck className="size-3.5" /> Waiting for your yes · nothing is
						saved until then
					</span>
				)}
				{m.display ?? m.text}
				{you && m.source && m.source !== "voice" && (
					<span className="ml-2 text-xs text-white/70">({m.source})</span>
				)}
			</div>
			{cards.length > 0 && (
				<div className="grid w-full gap-2 sm:grid-cols-2 xl:grid-cols-3">
					{cards.map((t) => (
						<TenderCard
							key={t.id}
							t={t}
							n={m.numberFrom != null ? m.numberFrom + cards.indexOf(t) : null}
						/>
					))}
				</div>
			)}
			{waiting && (
				<div className="flex gap-2">
					<button
						type="button"
						onClick={() => onAnswer(sampleText("yes", m.language))}
						className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-success px-4 text-sm font-semibold text-white hover:brightness-110 dark:text-background"
					>
						<IconCheck className="size-4" />
						{sampleText("yes", m.language)}
					</button>
					<button
						type="button"
						onClick={() => onAnswer(sampleText("no", m.language))}
						className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-4 text-sm font-semibold hover:bg-surface"
					>
						<IconX className="size-4" />
						{sampleText("no", m.language)}
					</button>
				</div>
			)}
			{latest && m.choices && m.choices.length > 0 && (
				<div className="flex max-w-[88%] flex-wrap gap-2">
					{m.choices.map((c) => (
						<button
							key={c}
							type="button"
							onClick={() => onAnswer(c)}
							className="rounded-full border border-voice/40 bg-voice-soft px-3 py-1.5 text-sm text-voice hover:brightness-105"
							lang={m.language}
						>
							{c}
						</button>
					))}
				</div>
			)}
		</motion.li>
	);
}

function Guide({ language }: { language: Language }) {
	return (
		<Card className="relative overflow-hidden p-5">
			<div
				aria-hidden
				className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-voice-solid/10 blur-2xl"
			/>
			<div className="flex items-start gap-3">
				<div className="flex-1">
					<h2 className="font-semibold">Try it in one minute</h2>
					<ol className="mt-2 space-y-1 text-sm text-muted">
						<li>
							1. Tap the mic (or press the space bar) and allow the microphone.
						</li>
						<li>
							2. Say{" "}
							<q className="text-ink" lang={language}>
								{sampleText("briefing", language)}
							</q>
							.
						</li>
						<li>3. Follow the suggestions under each answer, or tap them.</li>
					</ol>
				</div>
				<button
					type="button"
					onClick={() => closeGuide(true)}
					className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface hover:text-ink"
					aria-label="Close the guide"
				>
					<IconX className="size-4" />
				</button>
			</div>
		</Card>
	);
}

/** What the agents are waiting on (C6): answered by voice, listed here so it is never missed. */
function WaitingCard({
	language,
	onAsk,
}: {
	language: Language;
	onAsk: () => void;
}) {
	const requests = useDemoSelect((s) => s.requests);
	const pending = (requests ?? []).filter((r) => r.status === "pending");
	return (
		<Card className="p-5">
			<h2 className="flex items-center justify-between text-sm font-semibold">
				Waiting for you
				<span className="rounded-full bg-voice-soft px-2 py-0.5 text-xs text-voice">
					{pending.length}
				</span>
			</h2>
			{pending.length === 0 ? (
				<p className="mt-2 text-sm text-muted">
					Nothing is waiting. All answered.
				</p>
			) : (
				<ol className="mt-3 space-y-2 text-sm">
					{pending.map((r, i) => (
						<li key={r.id} className="flex gap-2">
							<span className="grid size-5 shrink-0 place-items-center rounded-full bg-surface text-xs font-semibold">
								{i + 1}
							</span>
							<span className="leading-snug" lang={language}>
								{r.ask[language]}
							</span>
						</li>
					))}
				</ol>
			)}
			{pending.length > 0 && (
				<button
					type="button"
					onClick={onAsk}
					className="mt-3 text-xs font-medium text-voice hover:underline"
					lang={language}
				>
					Say “{sampleText("pending", language)}”
				</button>
			)}
		</Card>
	);
}

export function TalkView() {
	const demo = useDemo();
	const scored = useScored();
	const messages = useMessages();
	const voice = useVoice();
	const [typed, setTyped] = useState("");
	const [typing, setTyping] = useState(false);
	const [showAll, setShowAll] = useState(false);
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
	// "More sentences" reaches every sample sentence, so the whole product works by tapping (F13).
	const everything: SampleKey[] = [
		...new Set<SampleKey>([
			...suggestions,
			...FLOW,
			...(Object.keys(SAMPLES) as SampleKey[]).filter(
				(k) => k !== "yes" && k !== "no",
			),
		]),
	];

	if (!demo || !scored) {
		return (
			<div
				className="h-96 animate-pulse rounded-3xl border border-border bg-card"
				aria-busy="true"
			/>
		);
	}

	const tap = (key: SampleKey) => {
		stopSpeaking();
		void handle(sampleText(key, language), "tapped");
	};

	return (
		<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
			<div className="flex min-w-0 flex-col gap-4">
				<div className="flex items-end justify-between gap-4">
					<div>
						<h1 className="text-2xl font-semibold tracking-tight">Talk</h1>
						<p className="mt-1 text-sm text-muted">
							Ask about today's tenders by voice. No login needed.
						</p>
					</div>
				</div>

				{!demo.guide_closed && <Guide language={language} />}
				<SpeechNotice error={voice.error} language={language} />

				<Card className="flex min-h-[22rem] flex-col p-4 sm:p-6">
					{messages.length === 0 ? (
						<div className="m-auto max-w-sm py-8 text-center">
							<LogoMark size={48} className="mx-auto" />
							<p className="mt-4 text-lg font-medium">
								Namaste. Tap the mic and ask.
							</p>
							<p className="mt-2 text-sm text-muted">
								For example:{" "}
								<q lang={language}>{sampleText("briefing", language)}</q>
							</p>
						</div>
					) : (
						<ol
							className="flex flex-col gap-4"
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
					<div ref={endRef} className="scroll-mb-64" />
				</Card>

				<div className="sticky bottom-[4.75rem] z-10 rounded-2xl border border-border bg-card/95 p-3 shadow-xl shadow-black/10 backdrop-blur sm:p-4 md:bottom-4">
					<MicButton language={language} />
					{voice.handsFree && (
						<p className="mt-2 rounded-lg bg-voice-soft px-3 py-2 text-xs text-voice">
							Hands-free is on: it listens again after every answer, so you can
							keep your eyes on the road. Say “ruko” or tap the mic to stop.
						</p>
					)}
					{waitingYes ? (
						<p className="mt-3 text-sm text-muted" lang={language}>
							Answer with{" "}
							<span className="font-medium text-ink">
								“{sampleText("yes", language)}”
							</span>{" "}
							or{" "}
							<span className="font-medium text-ink">
								“{sampleText("no", language)}”
							</span>
							. Nothing is saved until you say yes.
						</p>
					) : (
						<div className="mt-3 flex items-center gap-2">
							<span className="shrink-0 text-xs font-medium text-muted">
								{lastSuggest ? "Try next" : "Try"}
							</span>
							<div
								className={cx(
									"flex min-w-0 flex-1 gap-2",
									showAll
										? "flex-wrap"
										: "overflow-x-auto [scrollbar-width:none]",
								)}
							>
								{(showAll ? everything : suggestions.slice(0, 5)).map((key) => (
									<button
										key={key}
										type="button"
										onClick={() => tap(key)}
										className="shrink-0 rounded-full border border-border bg-surface px-3 py-1.5 text-sm transition-colors hover:border-voice/50 hover:bg-voice-soft hover:text-voice"
										lang={language}
									>
										{sampleText(key, language)}
									</button>
								))}
							</div>
						</div>
					)}
					<div className="mt-2 flex items-center justify-between gap-3 text-xs">
						{!waitingYes ? (
							<button
								type="button"
								onClick={() => setShowAll((v) => !v)}
								aria-expanded={showAll}
								className="text-muted hover:text-ink"
							>
								{showAll
									? "Fewer sentences"
									: `More sentences (${everything.length - Math.min(5, suggestions.length)})`}
							</button>
						) : (
							<span />
						)}
						<label className="ml-auto inline-flex cursor-pointer items-center gap-2 text-muted hover:text-ink">
							<input
								type="checkbox"
								className="peer sr-only"
								checked={voice.handsFree}
								onChange={(e) => {
									setHandsFree(e.target.checked);
									if (e.target.checked) afterReply(language);
								}}
							/>
							<span
								aria-hidden
								className="relative h-5 w-9 rounded-full bg-border transition-colors peer-checked:bg-voice-solid peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-focus after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-4"
							/>
							<span
								className={
									voice.handsFree ? "font-medium text-voice" : undefined
								}
							>
								Hands-free
							</span>
						</label>
						{typing ? null : (
							<button
								type="button"
								onClick={() => setTyping(true)}
								className="text-muted underline-offset-2 hover:text-ink hover:underline"
							>
								No microphone? Type instead
							</button>
						)}
					</div>
					{typing && (
						<form
							className="mt-2 flex gap-2"
							onSubmit={(e) => {
								e.preventDefault();
								const t = typed;
								setTyped("");
								void handle(t, "typed");
							}}
						>
							<label className="sr-only" htmlFor="type-instead">
								Type instead
							</label>
							<input
								id="type-instead"
								value={typed}
								onChange={(e) => setTyped(e.target.value)}
								placeholder={sampleText("list", language)}
								className="h-10 flex-1 rounded-xl border border-input-border bg-background px-3 text-sm"
								lang={language}
							/>
							<button
								type="submit"
								className="grid size-10 place-items-center rounded-xl bg-primary text-primary-fg"
								aria-label="Send"
							>
								<IconArrowRight className="size-4" />
							</button>
						</form>
					)}
				</div>
			</div>

			<aside className="space-y-4">
				<WaitingCard
					language={language}
					onAsk={() => {
						stopSpeaking();
						void handle(sampleText("pending", language), "tapped");
					}}
				/>
				<Card className="p-5">
					<h2 className="text-sm font-semibold">Your company profile</h2>
					<p className="mt-1 text-sm font-medium">
						{demo.profile.company_name}
					</p>
					<dl className="mt-3 space-y-2 text-sm">
						<div>
							<dt className="text-xs text-muted">What you do</dt>
							<dd>{demo.profile.keywords_include.join(", ")}</dd>
						</div>
						<div>
							<dt className="text-xs text-muted">Not for you</dt>
							<dd>{demo.profile.keywords_exclude.join(", ") || "—"}</dd>
						</div>
						<div>
							<dt className="text-xs text-muted">States</dt>
							<dd>{demo.profile.states.join(", ")}</dd>
						</div>
						<div>
							<dt className="text-xs text-muted">Value range · EMD limit</dt>
							<dd>
								{demo.profile.value_min !== null
									? inrShort(demo.profile.value_min)
									: "—"}{" "}
								–{" "}
								{demo.profile.value_max !== null
									? inrShort(demo.profile.value_max)
									: "—"}{" "}
								· up to{" "}
								{demo.profile.emd_max !== null
									? inrShort(demo.profile.emd_max)
									: "—"}
							</dd>
						</div>
					</dl>
					<p className="mt-3 text-xs text-muted">
						Say <q lang={language}>{sampleText("profile", language)}</q> to hear
						it.
					</p>
				</Card>

				<Card className="p-5 text-sm">
					<h2 className="flex items-center gap-2 font-semibold">
						<IconShield className="size-4 text-success" /> You stay in charge
					</h2>
					<p className="mt-2 text-muted">
						Nothing is kept or set aside until it reads it back and you say
						“haan”. Your browser's speech service turns speech into text;
						BidByVoice keeps only the text, in this browser.
					</p>
				</Card>

				{demo.guide_closed && (
					<button
						type="button"
						onClick={() => closeGuide(false)}
						className="flex items-center gap-1.5 text-sm text-muted hover:text-ink"
					>
						<IconQuestion className="size-4" /> Show the one-minute guide
					</button>
				)}
			</aside>
		</div>
	);
}
