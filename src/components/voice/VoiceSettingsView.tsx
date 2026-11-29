"use client";
import { useEffect, useState } from "react";
import {
	LANGUAGE_LABEL,
	type Language,
	OFFERED_LANGUAGES,
} from "@/domain/types";
import {
	CATALOG,
	type ProviderId,
	type ProviderInfo,
	provider,
	type VoiceKind,
	voicesFor,
} from "@/speech/catalog";
// Settings → Voice (BBV-58, 59, 60, 69, 70): who listens and who speaks. The browser is free and always
// there; a paid provider is used once its key is set. Keys stay on the server: this screen only ever sees
// "set" and the last characters. Everything shown here comes from the same resolver the app uses.
import { setSounds, useSounds } from "@/speech/chime";
import { RESULT_WORDS } from "@/speech/errors";
import {
	type SpeakProblem,
	type SpeakReport,
	unlockAudio,
	useSpeakReport,
} from "@/speech/player";
import { type Choice, candidates, hasKey, liveReady } from "@/speech/resolve";
import {
	current,
	type Health,
	loadVoiceSettings,
	removeKey,
	resetUsage,
	saveKey,
	setBargeIn,
	setChoice,
	setLive,
	setLiveMaxMinutes,
	setSoftLimit,
	setVoiceChoice,
	spend,
	testProvider,
	useVoiceSettings,
} from "@/speech/settings";
import { getEngine } from "@/speech/voice";
import { useDemoSelect } from "@/state/store";
import { IconChevronDown, IconShield, IconSpeaker } from "../icons";
import { Button, cx } from "../ui";
import { NoKeyBanner } from "./NoKeyBanner";

const LANGS: Language[] = OFFERED_LANGUAGES;

/** Plain language names for lists (the picker's labels mix scripts). */
const LANGUAGE_NAME: Record<Language, string> = {
	hi: "Hindi",
	te: "Telugu",
	kn: "Kannada",
	en: "English",
};

const SAMPLE: Record<Language, string> = {
	hi: "आज 3 नए matched tender हैं।",
	te: "ఈ రోజు 3 కొత్త matched టెండర్లు ఉన్నాయి.",
	kn: "ಇವತ್ತು 3 ಹೊಸ matched ಟೆಂಡರ್‌ಗಳಿವೆ.",
	en: "There are 3 new matched tenders today.",
};

function Section({
	title,
	note,
	children,
}: {
	title: string;
	note?: string;
	children: React.ReactNode;
}) {
	return (
		<section className="mt-10 first:mt-0">
			<h2 className="text-[17px] font-semibold">{title}</h2>
			{note && <p className="mt-1 text-[13px] text-muted">{note}</p>}
			<div className="mt-3">{children}</div>
		</section>
	);
}

/** The start and stop sounds of the mic, and the tap of vibration on phones. */
function SoundsSection() {
	const on = useSounds();
	return (
		<Section
			title="Mic sounds"
			note="A short sound when it starts listening and when it has heard you, so you know without looking."
		>
			<label className="flex w-fit items-center gap-3 text-[15px]">
				<button
					type="button"
					role="switch"
					aria-checked={on}
					onClick={() => setSounds(!on)}
					className={cx(
						"relative h-6 w-10 shrink-0 rounded-full transition-colors",
						on ? "bg-voice-solid" : "bg-black/15 dark:bg-white/20",
					)}
				>
					<span
						className={cx(
							"absolute top-0.5 size-5 rounded-full bg-white shadow transition-[left]",
							on ? "left-[18px]" : "left-0.5",
						)}
					/>
				</button>
				Play mic sounds
			</label>
		</Section>
	);
}

function Dot({ tone }: { tone: "ok" | "idle" | "bad" | "off" }) {
	return (
		<span
			aria-hidden
			className={cx(
				"inline-block size-2 shrink-0 rounded-full",
				tone === "ok" && "bg-success",
				tone === "idle" && "bg-voice-solid",
				tone === "bad" && "bg-danger",
				tone === "off" && "bg-muted/40",
			)}
		/>
	);
}

function money(n: number, currency: "USD" | "INR") {
	return new Intl.NumberFormat("en-IN", {
		style: "currency",
		currency,
		maximumFractionDigits: n < 1 ? 3 : 2,
	}).format(n);
}

function useInUse(): Set<ProviderId> {
	// Reading the store re-renders the caller when choices or keys change.
	useVoiceSettings();
	const ids = new Set<ProviderId>();
	for (const l of LANGS)
		for (const k of ["listen", "speak"] as VoiceKind[])
			ids.add(current(k, l).provider);
	return ids;
}

function TestButton({ p, kind }: { p: ProviderInfo; kind: VoiceKind }) {
	const s = useVoiceSettings();
	const [busy, setBusy] = useState(false);
	const h: Health | undefined = s.health[`${p.id}:${kind}`];
	const chosen = useDemoSelect((d) => d.language) ?? "hi";
	// Test in the language you speak when the provider has it, else its first one.
	const lang = (
		p[kind]?.languages.includes(chosen)
			? chosen
			: (p[kind]?.languages[0] ?? "en")
	) as Language;
	return (
		<span className="inline-flex items-center gap-2">
			<Button
				size="sm"
				disabled={busy}
				onClick={async () => {
					if (kind === "speak") unlockAudio();
					setBusy(true);
					await testProvider(p.id, kind, lang);
					setBusy(false);
				}}
			>
				{busy
					? "Testing…"
					: kind === "listen"
						? "Test listening"
						: "Test speaking"}
			</Button>
			{h && !busy && (
				<span
					className={cx(
						"text-[12px]",
						h.result === "ok" && (!h.played || h.played === "played")
							? "text-success"
							: "text-danger",
					)}
					aria-live="polite"
				>
					{RESULT_WORDS[h.result]}
					{h.result === "ok" && h.ms !== undefined ? ` · ${h.ms} ms` : ""}
					{h.played === "played" && " · you should have heard it"}
					{h.played === "blocked" &&
						", but the browser blocked the sound. Click Test again."}
					{h.played === "failed" && ", but this browser could not play it"}
				</span>
			)}
		</span>
	);
}

function KeyField({ p }: { p: ProviderInfo }) {
	const s = useVoiceSettings();
	const family = p.keyFamily;
	const k = family ? s.keys[family] : undefined;
	const [editing, setEditing] = useState(false);
	const [value, setValue] = useState("");
	const [region, setRegion] = useState(k?.region ?? "");
	const [show, setShow] = useState(false);
	const [msg, setMsg] = useState<string | null>(null);
	const [confirmRemove, setConfirmRemove] = useState(false);
	if (!family) return null;
	const shared = CATALOG.filter((x) => x.keyFamily === family && x.id !== p.id);

	if (k?.set && !editing)
		return (
			<div className="flex flex-wrap items-center gap-x-3 gap-y-2">
				<span className="text-[13px]">
					Key set <span className="font-mono text-muted">••••{k.tail}</span>
					{p.needsRegion && k.region ? ` · ${k.region}` : ""}
					<span className="text-muted">
						{k.source === "server"
							? " · from the server's settings"
							: " · saved in this browser"}
					</span>
				</span>
				{k.source === "typed" && (
					<>
						<Button size="sm" onClick={() => setEditing(true)}>
							Replace
						</Button>
						{confirmRemove ? (
							<span className="inline-flex items-center gap-2 text-[12px] text-muted">
								Remove it? {p.name} stops being used
								{shared.length
									? ` (also for ${shared.map((x) => x.name).join(", ")})`
									: ""}
								.
								<Button
									size="sm"
									variant="primary"
									onClick={async () => {
										await removeKey(family);
										setConfirmRemove(false);
									}}
								>
									Remove
								</Button>
								<Button size="sm" onClick={() => setConfirmRemove(false)}>
									Cancel
								</Button>
							</span>
						) : (
							<Button size="sm" onClick={() => setConfirmRemove(true)}>
								Remove
							</Button>
						)}
					</>
				)}
			</div>
		);

	return (
		<form
			className="flex flex-wrap items-center gap-2"
			onSubmit={async (e) => {
				e.preventDefault();
				setMsg(null);
				const r = await saveKey(family, value, p.needsRegion ? region : null);
				if (r === "saved") {
					setValue("");
					setEditing(false);
					setShow(false);
				} else
					setMsg(
						r === "key_format"
							? "That doesn't look like a key (no spaces, at least 8 characters)."
							: r === "region_format"
								? "Region looks wrong, e.g. centralindia."
								: "Couldn't save the key. Try again.",
					);
			}}
		>
			<label className="sr-only" htmlFor={`key-${p.id}`}>
				{p.name} API key
			</label>
			<input
				id={`key-${p.id}`}
				type={show ? "text" : "password"}
				value={value}
				onChange={(e) => setValue(e.target.value)}
				placeholder="Paste your API key"
				autoComplete="off"
				spellCheck={false}
				className="h-9 min-w-0 flex-1 rounded-[10px] bg-fill px-3 font-mono text-[13px] placeholder:font-sans placeholder:text-muted sm:max-w-xs"
			/>
			{p.needsRegion && (
				<>
					<label className="sr-only" htmlFor={`region-${p.id}`}>
						{p.name} region
					</label>
					<input
						id={`region-${p.id}`}
						value={region}
						onChange={(e) => setRegion(e.target.value)}
						placeholder="Region, e.g. centralindia"
						className="h-9 w-48 rounded-[10px] bg-fill px-3 text-[13px] placeholder:text-muted"
					/>
				</>
			)}
			<Button size="sm" onClick={() => setShow((v) => !v)} aria-pressed={show}>
				{show ? "Hide" : "Show"}
			</Button>
			<Button
				size="sm"
				variant="primary"
				type="submit"
				disabled={!value.trim()}
			>
				Save key
			</Button>
			{editing && (
				<Button size="sm" onClick={() => setEditing(false)}>
					Cancel
				</Button>
			)}
			{msg && <p className="w-full text-[12px] text-danger">{msg}</p>}
		</form>
	);
}

/** Built for Indian languages and Hindi–English mixing: the one to add first. */
const RECOMMENDED = "sarvam";

function ProviderCard({ p, inUse }: { p: ProviderInfo; inUse: boolean }) {
	const s = useVoiceSettings();
	const keyed = hasKey(p.id, s.keys);
	const problems = (["listen", "speak"] as VoiceKind[])
		.map((k) => s.health[`${p.id}:${k}`])
		.filter((h): h is Health => Boolean(h && h.result !== "ok"));
	const tone = !keyed ? "off" : problems.length ? "bad" : inUse ? "ok" : "idle";
	const status = !keyed
		? "Key not set"
		: problems.length
			? RESULT_WORDS[problems[0].result]
			: inUse
				? "In use"
				: "Ready";
	const langs = [
		...new Set([
			...(p.listen?.languages ?? []),
			...(p.speak?.languages ?? []),
			...(p.live?.languages ?? []),
		]),
	].filter((l) => OFFERED_LANGUAGES.includes(l));
	return (
		<li className="px-5 py-4">
			<div className="flex flex-wrap items-start gap-x-3 gap-y-1">
				<div className="min-w-0 flex-1">
					<p className="flex items-center gap-2 text-[15px] font-semibold">
						{p.name}
						{p.id === "browser" && (
							<span className="rounded-md bg-fill px-1.5 py-0.5 text-[11px] font-semibold text-muted">
								Default · free
							</span>
						)}
						{p.id === RECOMMENDED && (
							<span className="rounded-md bg-voice-soft px-1.5 py-0.5 text-[11px] font-semibold text-voice">
								Recommended for Hindi and Telugu
							</span>
						)}
					</p>
					<p className="mt-0.5 text-[13px] text-muted">{p.blurb}</p>
					<p className="mt-1 text-[12px] text-muted">
						{[
							p.listen && "Listens",
							p.speak && "Speaks",
							p.live && "Live voice-to-voice",
						]
							.filter(Boolean)
							.join(" · ")}{" "}
						· {langs.map((l) => LANGUAGE_NAME[l]).join(", ")}
						{p.price &&
							` · about ${[
								p.price.listenPerMin !== undefined &&
									`${money(p.price.listenPerMin, p.price.currency)}/min listening`,
								p.price.speakPer1k !== undefined &&
									`${money(p.price.speakPer1k, p.price.currency)}/1,000 characters spoken`,
								p.price.livePerMin !== undefined &&
									`${money(p.price.livePerMin, p.price.currency)}/min Live`,
							]
								.filter(Boolean)
								.join(", ")}`}
					</p>
				</div>
				<span className="inline-flex items-center gap-1.5 text-[13px]">
					<Dot tone={p.id === "browser" ? (inUse ? "ok" : "idle") : tone} />
					{p.id === "browser" ? (inUse ? "In use" : "Ready") : status}
				</span>
			</div>
			{p.keyFamily && (
				<div className="mt-3 space-y-3">
					<KeyField p={p} />
					{keyed && (
						<div className="flex flex-wrap gap-x-4 gap-y-2">
							{p.listen && <TestButton p={p} kind="listen" />}
							{p.speak && <TestButton p={p} kind="speak" />}
						</div>
					)}
					{!keyed && p.signupUrl && (
						<a
							href={p.signupUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-block text-[13px] font-medium text-voice hover:underline"
						>
							Get a key ↗
						</a>
					)}
				</div>
			)}
		</li>
	);
}

function ChoiceSelect({
	kind,
	language,
}: {
	kind: VoiceKind;
	language: Language;
}) {
	const s = useVoiceSettings();
	const saved: Choice = s.prefs[kind][language] ?? "auto";
	// A provider chosen before its key was removed is not used: show Automatic, which is what runs.
	const choice: Choice =
		saved !== "auto" && !hasKey(saved, s.keys) && saved !== "browser"
			? "auto"
			: saved;
	const used = current(kind, language).provider;
	const options = candidates(kind, language, s.fake);
	return (
		<label className="block">
			<span className="sr-only">
				{kind === "listen" ? "Listening" : "Speaking"} in{" "}
				{LANGUAGE_LABEL[language]}
			</span>
			<select
				value={choice}
				onChange={(e) => setChoice(kind, language, e.target.value as Choice)}
				className="h-9 w-full rounded-[10px] bg-fill px-2.5 text-[13px]"
			>
				<option value="auto">Automatic ({provider(used).name})</option>
				{options.map((id) => (
					<option key={id} value={id} disabled={!hasKey(id, s.keys)}>
						{provider(id).name}
						{hasKey(id, s.keys) ? "" : " (key not set)"}
					</option>
				))}
			</select>
		</label>
	);
}

function LanguageRow({ language }: { language: Language }) {
	useVoiceSettings();
	const speak = current("speak", language);
	const listen = current("listen", language);
	const voices = voicesFor(speak.provider, language);
	const report = useSpeakReport();
	const [asked, setAsked] = useState<number | null>(null);
	const [playing, setPlaying] = useState(false);
	return (
		<tr className="align-top">
			<th
				scope="row"
				className="py-3 pl-5 pr-3 text-left text-[15px] font-medium"
				lang={language}
			>
				{LANGUAGE_LABEL[language]}
			</th>
			<td className="px-3 py-3">
				<ChoiceSelect kind="listen" language={language} />
				<p className="mt-1 text-[12px] text-muted">
					In use: {provider(listen.provider).name}
				</p>
			</td>
			<td className="px-3 py-3">
				<ChoiceSelect kind="speak" language={language} />
				<p className="mt-1 text-[12px] text-muted">
					In use: {provider(speak.provider).name}
				</p>
			</td>
			<td className="py-3 pl-3 pr-5">
				<div className="flex items-center gap-2">
					{voices.length > 0 ? (
						<label className="min-w-0 flex-1">
							<span className="sr-only">
								Voice for {LANGUAGE_LABEL[language]}
							</span>
							<select
								value={speak.voice ?? ""}
								onChange={(e) =>
									setVoiceChoice(speak.provider, language, e.target.value)
								}
								className="h-9 w-full rounded-[10px] bg-fill px-2.5 text-[13px]"
							>
								{voices.map((v) => (
									<option key={v.id} value={v.id}>
										{v.name}
									</option>
								))}
							</select>
						</label>
					) : (
						<span className="min-w-0 flex-1 text-[13px] text-muted">
							This device's voice
						</span>
					)}
					<Button
						size="sm"
						aria-label={`Play a sample in ${LANGUAGE_LABEL[language]}`}
						disabled={playing}
						onClick={async () => {
							unlockAudio();
							getEngine().cancelSpeech();
							setAsked(Date.now());
							setPlaying(true);
							await getEngine().speak(SAMPLE[language], language, 1);
							setPlaying(false);
						}}
					>
						<IconSpeaker className="size-4" />
						{playing ? "Playing…" : "Play"}
					</Button>
				</div>
				{asked &&
					!playing &&
					report &&
					report.language === language &&
					report.at >= asked && <PlayResult report={report} />}
			</td>
		</tr>
	);
}

/** What the last Play did: heard from the voice in use, from another one, or not at all, and why. */
function PlayResult({ report }: { report: SpeakReport }) {
	const meant = provider(report.meant).name;
	const lang = LANGUAGE_NAME[report.language];
	const why = (p: SpeakProblem) =>
		p === "blocked"
			? "the browser blocked the sound"
			: p === "no_browser_voice"
				? `this browser has no ${lang} voice`
				: RESULT_WORDS[p].toLowerCase();
	let text: string;
	let ok = false;
	if (report.problem === "blocked")
		text = "The browser blocked the sound. Click Play again.";
	else if (report.spoke === report.meant && !report.problem) {
		text = `Played with ${meant}.`;
		ok = true;
	} else if (report.spoke === null && report.meant === "browser")
		text = `Nothing to play: this browser has no ${lang} voice. Add a key for a paid voice, or open BidByVoice in Chrome or Edge.`;
	else if (report.spoke === null)
		text = `${meant}: ${why(report.problem ?? "other")}. This browser has no ${lang} voice to fall back on, so nothing played.`;
	else
		text = `${meant}: ${why(report.problem ?? "other")}. Played with ${provider(report.spoke).name} instead.`;
	return (
		<p
			role="status"
			className={cx("mt-1.5 text-[12px]", ok ? "text-success" : "text-danger")}
		>
			{text}
		</p>
	);
}

function LiveSection() {
	const s = useVoiceSettings();
	const languages = useDemoSelect((d) => d.languages) ?? ["hi", "en"];
	const can = liveReady({ ...s.prefs, live: true }, s.keys, languages);
	const [test, setTest] = useState<string | null>(null);
	const on = s.prefs.live && Boolean(can.provider);
	return (
		<Section
			title="Live conversation"
			note="One continuous conversation with a voice model: it listens and answers with almost no delay. Every answer still comes from BidByVoice, and a change is saved only after your spoken yes."
		>
			<div className="space-y-3 rounded-2xl bg-card px-5 py-4 ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
				<label className="flex items-center gap-3">
					<input
						type="checkbox"
						checked={on}
						disabled={!can.provider}
						onChange={(e) => setLive(e.target.checked)}
						className="size-4 accent-voice-solid"
					/>
					<span className="text-[15px] font-medium">
						Use Live when I tap the mic
					</span>
				</label>
				<p className="text-[13px] text-muted">
					{can.provider
						? `With ${provider(can.provider).name}, for ${languages.map((l) => LANGUAGE_LABEL[l]).join(" and ")}. Off by default; paid by the minute.`
						: can.reason}
				</p>
				<div className="flex flex-wrap items-center gap-x-4 gap-y-2">
					<label className="inline-flex items-center gap-2 text-[13px] text-muted">
						End a session after
						<input
							type="number"
							min={1}
							max={60}
							defaultValue={s.prefs.liveMaxMinutes}
							onBlur={(e) => setLiveMaxMinutes(Number(e.target.value))}
							aria-label="Minutes before a Live session ends"
							className="h-8 w-16 rounded-lg bg-fill px-2 text-ink"
						/>
						minutes
					</label>
					{can.provider && (
						<span className="inline-flex items-center gap-2">
							<Button
								size="sm"
								onClick={async () => {
									setTest("Testing…");
									const res = await fetch("/api/realtime/session", {
										method: "POST",
										headers: { "Content-Type": "application/json" },
										body: JSON.stringify({ provider: can.provider, languages }),
									}).catch(() => null);
									const d = (await res?.json().catch(() => null)) as {
										error?: keyof typeof RESULT_WORDS;
									} | null;
									setTest(
										res?.ok
											? RESULT_WORDS.ok
											: RESULT_WORDS[d?.error ?? "unreachable"],
									);
								}}
							>
								Test Live
							</Button>
							{test && <span className="text-[12px] text-muted">{test}</span>}
						</span>
					)}
				</div>
			</div>
		</Section>
	);
}

function UsageSection() {
	const s = useVoiceSettings();
	const used = CATALOG.filter((p) => s.usage[p.id] || s.prefs.softLimit[p.id]);
	return (
		<Section
			title="Usage and cost"
			note="Counted in this browser. Estimates from list prices; your provider's bill is what counts."
		>
			{used.length === 0 ? (
				<p className="rounded-2xl bg-card px-5 py-4 text-[13px] text-muted ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
					No paid voice used yet.
				</p>
			) : (
				<ul className="divide-y divide-border overflow-hidden rounded-2xl bg-card ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
					{used.map((p) => {
						const u = s.usage[p.id] ?? { seconds: 0, chars: 0, liveSeconds: 0 };
						const cur = p.price?.currency ?? "USD";
						return (
							<li
								key={p.id}
								className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 text-[13px]"
							>
								<span className="w-28 font-medium">{p.name}</span>
								<span className="text-muted">
									{u.liveSeconds
										? `${Math.round(u.liveSeconds / 60)} min Live · `
										: ""}
									{Math.round(u.seconds)} s listened ·{" "}
									{u.chars.toLocaleString("en-IN")} characters spoken
								</span>
								<span className="font-medium tabular-nums">
									{p.price
										? `≈ ${money(spend(p.id, s.usage), cur)}`
										: "No charge"}
								</span>
								<label className="ml-auto inline-flex items-center gap-2 text-muted">
									Stop at
									<input
										type="number"
										min={0}
										step="any"
										defaultValue={s.prefs.softLimit[p.id] ?? ""}
										onBlur={(e) =>
											setSoftLimit(p.id, Number(e.target.value) || null)
										}
										placeholder="no limit"
										aria-label={`Spending limit for ${p.name} in ${cur}`}
										className="h-8 w-24 rounded-lg bg-fill px-2 text-ink"
									/>
									{cur}
								</label>
							</li>
						);
					})}
				</ul>
			)}
			{used.length > 0 && (
				<button
					type="button"
					onClick={resetUsage}
					className="mt-2 text-[13px] font-medium text-voice hover:underline"
				>
					Reset the counts
				</button>
			)}
		</Section>
	);
}

export function VoiceSettingsView() {
	const s = useVoiceSettings();
	const inUse = useInUse();
	useEffect(() => {
		void loadVoiceSettings();
	}, []);
	const list = CATALOG.filter((p) => !p.testOnly || s.fake);
	// The free browser voice and the recommended provider first, with any provider that has a key;
	// the others are one tap away, so the screen is not a wall of choices.
	const first = (p: ProviderInfo) =>
		p.id === "browser" ||
		p.id === RECOMMENDED ||
		p.testOnly ||
		hasKey(p.id, s.keys);
	const top = list.filter(first);
	const rest = list.filter((p) => !first(p));

	return (
		<div className="mx-auto max-w-4xl">
			<div className="mb-6">
				<NoKeyBanner showLink={false} />
			</div>
			<p className="text-[15px] text-muted">
				BidByVoice works with no key: the browser listens and speaks. Add a key
				to use a paid voice for the languages it does best; if it fails or runs
				out of credit, the browser takes over.
			</p>

			<div className="mt-8">
				<Section title="Providers">
					<ul className="divide-y divide-border overflow-hidden rounded-2xl bg-card ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
						{top.map((p) => (
							<ProviderCard key={p.id} p={p} inUse={inUse.has(p.id)} />
						))}
					</ul>
					{rest.length > 0 && (
						<details className="group mt-3">
							<summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-md px-1 text-[13px] font-medium text-voice hover:underline [&::-webkit-details-marker]:hidden">
								<IconChevronDown className="size-4 transition-transform group-open:rotate-180" />
								<span className="group-open:hidden">
									More providers ({rest.length})
								</span>
								<span className="hidden group-open:inline">
									Fewer providers
								</span>
							</summary>
							<ul className="mt-2 divide-y divide-border overflow-hidden rounded-2xl bg-card ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
								{rest.map((p) => (
									<ProviderCard key={p.id} p={p} inUse={inUse.has(p.id)} />
								))}
							</ul>
						</details>
					)}
				</Section>

				<Section
					title="By language"
					note="Automatic picks the best provider with a key for each language, else the browser."
				>
					<div className="overflow-x-auto rounded-2xl bg-card ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
						<table className="w-full min-w-[640px] text-left">
							<thead>
								<tr className="border-b border-border text-[12px] font-medium text-muted">
									<th scope="col" className="py-2.5 pl-5 pr-3 font-medium">
										Language
									</th>
									<th scope="col" className="px-3 py-2.5 font-medium">
										Listening
									</th>
									<th scope="col" className="px-3 py-2.5 font-medium">
										Speaking
									</th>
									<th scope="col" className="py-2.5 pl-3 pr-5 font-medium">
										Voice
									</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-border">
								{LANGS.map((l) => (
									<LanguageRow key={l} language={l} />
								))}
							</tbody>
						</table>
					</div>
				</Section>

				<Section
					title="Interrupting a reply"
					note="Start speaking while a reply plays to stop it and be heard. Best with headphones, so the reply isn't heard as you."
				>
					<fieldset className="flex gap-0.5 rounded-[10px] bg-fill p-0.5 sm:w-fit">
						<legend className="sr-only">Interrupt by speaking</legend>
						{(
							[
								["off", "Off"],
								["headphones", "With headphones"],
								["on", "Always"],
							] as const
						).map(([v, label]) => (
							<button
								key={v}
								type="button"
								aria-pressed={s.prefs.bargeIn === v}
								onClick={() => setBargeIn(v)}
								className={cx(
									"rounded-lg px-3 py-1.5 text-[13px] font-medium",
									s.prefs.bargeIn === v
										? "bg-card text-ink shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
										: "text-muted hover:text-ink",
								)}
							>
								{label}
							</button>
						))}
					</fieldset>
				</Section>

				<SoundsSection />

				<LiveSection />

				<UsageSection />

				<p className="mt-10 flex gap-2 text-[13px] leading-relaxed text-muted">
					<IconShield className="mt-0.5 size-4 shrink-0" />
					With the browser voice, your browser's speech service turns speech
					into text. With a paid provider, the recorded sentence or the reply
					text goes to that provider. BidByVoice keeps only the text, never
					audio; keys stay on the server and are never sent to this page.
				</p>
			</div>
		</div>
	);
}
