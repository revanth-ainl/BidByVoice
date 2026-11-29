"use client";
// Voice everywhere: the mic, the voice sheet and the voice status follow the user to every screen. Tap the mic
// (or press space) on Tenders, the tender panel, the Activity log or Voice settings, and it listens right
// there: the sheet shows what was heard and the answer, and the screen behind it reacts (a spoken filter
// narrows the list you are looking at; "isko rakh lo" in a tender panel means that tender).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { sampleText } from "@/conversation/engine";
import { useMessages } from "@/conversation/messages";
import { listenIn, runTurn, wireVoice } from "@/conversation/turn";
import { LANGUAGE_LABEL, type Language } from "@/domain/types";
import type { SampleKey } from "@/language/samples";
import { unlockOnFirstGesture } from "@/speech/player";
import { liveReady } from "@/speech/resolve";
import { useVoiceSettings } from "@/speech/settings";
import { setSheetOpen, sheetFrom, useSheetOpen } from "@/speech/sheet";
import {
	listen,
	setHandsFree,
	setLiveConfig,
	stopLive,
	stopSpeaking,
	useVoice,
} from "@/speech/voice";
import { useDemoSelect, useScored } from "@/state/store";
import { IconArrowRight, IconShield, IconX } from "../icons";
import { LogoMark } from "../Logo";
import { MicStatus, MicToggle } from "../talk/MicButton";
import { TenderList } from "../talk/TalkView";
import { Button } from "../ui";

const onTalk = (path: string) => path === "/talk" || path.startsWith("/talk/");

/** What to try saying, for the screen you are on. */
function hintFor(path: string): SampleKey {
	if (path.startsWith("/tenders")) return "filter";
	if (path.startsWith("/activity")) return "undo";
	return "briefing";
}

/** Wire the mic to the conversation once, and keep Live in step with the chosen language and keys. */
export function VoiceWiring() {
	const languages = useDemoSelect((s) => s.languages) ?? ["hi"];
	const s = useVoiceSettings();
	const live = liveReady(s.prefs, s.keys, languages);
	const key = `${live.provider}:${languages.join(",")}`;
	useEffect(() => {
		wireVoice();
		unlockOnFirstGesture();
	}, []);
	// biome-ignore lint/correctness/useExhaustiveDependencies: keyed on the provider and languages only
	useEffect(() => {
		setLiveConfig(
			live.provider ? { provider: live.provider, languages } : null,
		);
	}, [key]);
	return null;
}

function useLanguage(): Language {
	const languages = useDemoSelect((s) => s.languages) ?? ["hi"];
	return languages[0] ?? "hi";
}

/** Desktop: a large floating mic at the bottom right of every screen except Talk (which has its own). */
export function FloatingMic() {
	const path = usePathname();
	const language = useLanguage();
	if (onTalk(path)) return null;
	return (
		<div className="fixed bottom-6 right-6 z-30 hidden md:block">
			<MicToggle
				language={language}
				size="lg"
				onPress={() => setSheetOpen(true)}
			/>
		</div>
	);
}

/** Phones: the mic in the middle of the tab bar, raised, on every screen. */
export function TabBarMic() {
	const path = usePathname();
	const language = useLanguage();
	return (
		<div className="-mt-7 flex flex-col items-center">
			<MicToggle
				language={language}
				size="lg"
				spaceKey={false}
				onPress={() => {
					if (!onTalk(path)) setSheetOpen(true);
				}}
			/>
			<span className="text-[11px] font-medium text-voice">Speak</span>
		</div>
	);
}

/** Listening in place: what was heard and the answer, over the screen you are on. */
export function VoiceSheet() {
	const path = usePathname();
	const open = useSheetOpen();
	const voice = useVoice();
	const messages = useMessages();
	const scored = useScored();
	const language = useLanguage();

	// Listening on another screen (hands-free, or after a read-back) opens the sheet by itself.
	useEffect(() => {
		if (!onTalk(path) && voice.state !== "ready") setSheetOpen(true);
	}, [voice.state, path]);
	useEffect(() => {
		if (onTalk(path)) setSheetOpen(false);
	}, [path]);

	if (!open || onTalk(path)) return null;
	// Only this sheet's turns are shown; the full conversation is on Talk.
	const turns = messages.slice(sheetFrom());
	const app = [...turns].reverse().find((m) => m.who === "app") ?? null;
	const you = [...turns].reverse().find((m) => m.who === "you") ?? null;
	const latest = turns[turns.length - 1];
	const waiting = Boolean(app?.confirm && latest?.id === app.id);
	const cards = (app?.tenders ?? [])
		.map((id) => scored?.find((t) => t.id === id))
		.filter((t): t is NonNullable<typeof t> => Boolean(t));
	const busy = voice.state !== "ready";

	return (
		<section
			aria-label="Voice"
			className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[60] mx-auto max-h-[60vh] max-w-xl overflow-y-auto rounded-3xl bg-card p-4 shadow-[0_20px_60px_rgba(0,0,0,0.2)] ring-1 ring-black/[0.08] md:bottom-28 dark:ring-white/10"
		>
			<div className="flex items-center gap-3">
				{busy ? (
					<MicStatus language={language} />
				) : (
					<p className="min-w-0 flex-1 px-1 text-[15px] font-medium">
						{turns.length ? "Done" : "Tap the mic and speak"}
					</p>
				)}
				<Link
					href="/talk"
					className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-voice hover:underline"
				>
					Open conversation
					<IconArrowRight className="size-3.5" />
				</Link>
				<button
					type="button"
					onClick={() => {
						stopSpeaking();
						setSheetOpen(false);
					}}
					aria-label="Close voice"
					className="grid size-8 shrink-0 place-items-center rounded-full bg-fill text-muted hover:text-ink"
				>
					<IconX className="size-4" />
				</button>
			</div>

			{you && (
				<p
					className="mt-3 ml-auto w-fit max-w-[85%] rounded-[18px] bg-fill px-3.5 py-2 text-[15px]"
					lang={you.language}
				>
					{you.text}
				</p>
			)}
			{app && (
				<div className="mt-3 flex gap-3">
					<LogoMark size={24} className="mt-0.5 shrink-0" />
					<div className="min-w-0 flex-1 space-y-3">
						<p className="text-[15px] leading-relaxed" lang={app.language}>
							{app.display ?? app.text}
						</p>
						{cards.length > 0 && (
							<TenderList
								tenders={cards.slice(0, 3)}
								numberFrom={app.numberFrom ?? null}
							/>
						)}
						{waiting && (
							<div className="rounded-2xl bg-fill p-3">
								<p className="flex items-center gap-2 text-[13px] text-muted">
									<IconShield className="size-4 shrink-0" />
									Waiting for your yes. Nothing is saved until then.
								</p>
								<div className="mt-2 flex gap-2">
									<Button
										size="sm"
										className="flex-1"
										onClick={() =>
											void runTurn(sampleText("no", app.language), "tapped")
										}
									>
										{sampleText("no", app.language)}
									</Button>
									<Button
										size="sm"
										variant="primary"
										className="flex-1"
										onClick={() =>
											void runTurn(sampleText("yes", app.language), "tapped")
										}
									>
										{sampleText("yes", app.language)}
									</Button>
								</div>
							</div>
						)}
						{latest?.id === app.id && app.choices && app.choices.length > 0 && (
							<div className="flex flex-wrap gap-2">
								{app.choices.map((c) => (
									<Button
										key={c}
										size="sm"
										onClick={() => void runTurn(c, "tapped")}
									>
										<span lang={app.language}>{c}</span>
									</Button>
								))}
							</div>
						)}
					</div>
				</div>
			)}
			{!turns.length && !busy && (
				<p className="mt-2 px-1 text-[13px] text-muted" lang={language}>
					Try: “{sampleText(hintFor(path), language)}”
				</p>
			)}
		</section>
	);
}

/** Top bar: what the voice is doing, and a change waiting for your yes, on every screen except Talk. */
export function TopBarVoice() {
	const path = usePathname();
	const voice = useVoice();
	const messages = useMessages();
	const sheetOpen = useSheetOpen();
	const language = useLanguage();
	if (onTalk(path)) return null;
	const latest = messages[messages.length - 1];
	const waiting = latest?.who === "app" && latest.confirm && !sheetOpen;
	const status =
		voice.state === "listening"
			? voice.live
				? "Live · listening"
				: "Listening…"
			: voice.state === "speaking"
				? "Speaking"
				: voice.state === "understanding"
					? "Understanding…"
					: voice.handsFree
						? "Hands-free on"
						: null;
	return (
		<div className="flex items-center gap-2">
			{status && (
				<span
					role="status"
					className="inline-flex items-center gap-1.5 rounded-full bg-voice-soft px-2.5 py-1 text-[12px] font-medium text-voice"
				>
					<span
						aria-hidden
						className="size-1.5 rounded-full bg-voice-solid motion-safe:animate-pulse"
					/>
					{status}
					{(voice.state === "speaking" || voice.live || voice.handsFree) && (
						<button
							type="button"
							onClick={() => {
								stopSpeaking();
								if (voice.live) stopLive();
								if (voice.handsFree) setHandsFree(false);
							}}
							className="ml-1 font-semibold hover:underline"
						>
							Stop
						</button>
					)}
				</span>
			)}
			{waiting && latest && (
				<span className="hidden items-center gap-2 rounded-full bg-warn-soft py-1 pl-3 pr-1 text-[12px] font-medium sm:inline-flex">
					Waiting for your yes
					<button
						type="button"
						onClick={() =>
							void runTurn(sampleText("no", latest.language), "tapped")
						}
						className="rounded-full bg-card px-2.5 py-0.5 hover:brightness-95"
					>
						{sampleText("no", latest.language)}
					</button>
					<button
						type="button"
						onClick={() =>
							void runTurn(sampleText("yes", latest.language), "tapped")
						}
						className="rounded-full bg-voice-solid px-2.5 py-0.5 text-white hover:brightness-110"
					>
						{sampleText("yes", latest.language)}
					</button>
				</span>
			)}
			<span className="sr-only">Language: {LANGUAGE_LABEL[language]}</span>
		</div>
	);
}

/** Listen in place from a button on any screen (for example the tender panel). */
export function listenHere() {
	setSheetOpen(true);
	stopSpeaking();
	void listen(listenIn());
}

/** Run a sentence on any screen as if it were spoken, with the answer in the voice sheet. */
export function askHere(text: string) {
	setSheetOpen(true);
	stopSpeaking();
	void runTurn(text, "tapped");
}
