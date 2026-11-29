"use client";
// The speech engine the app uses (BBV-55, 57, 61): for each turn it asks the resolver which provider listens
// and which speaks. The browser is the default and the floor; a paid provider runs through our server, and
// any failure moves on to the next provider and finally back to the browser, never breaking the conversation.
import type { Language } from "@/domain/types";
import { type ProviderId, provider } from "./catalog";
import {
	type BrowserSpeech,
	type ListenHandlers,
	type SpeechEngine,
	type Support,
	sentences,
} from "./engine";
import { shouldFallBack, type VoiceErrorKind } from "./errors";
import { LiveStream } from "./live";
import {
	playClip,
	type SpeakProblem,
	setSpeakReport,
	stopClip,
} from "./player";
import { MicError, openMic, record } from "./recorder";
import {
	current,
	loadVoiceSettings,
	markFailure,
	recordUsage,
	setNotice,
} from "./settings";

type TestWindow = Window & { __bbvFakeHeard?: string[] };

/** A short silent WAV, used when tests stand in for the microphone. */
function silentWav(): Blob {
	const n = 1600;
	const buf = new ArrayBuffer(44 + n * 2);
	const v = new DataView(buf);
	const w = (o: number, s: string) => {
		for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
	};
	w(0, "RIFF");
	v.setUint32(4, 36 + n * 2, true);
	w(8, "WAVE");
	w(12, "fmt ");
	v.setUint32(16, 16, true);
	v.setUint16(20, 1, true);
	v.setUint16(22, 1, true);
	v.setUint32(24, 16000, true);
	v.setUint32(28, 32000, true);
	v.setUint16(32, 2, true);
	v.setUint16(34, 16, true);
	w(36, "data");
	v.setUint32(40, n * 2, true);
	return new Blob([buf], { type: "audio/wav" });
}

async function errorOf(res: Response | null): Promise<VoiceErrorKind> {
	if (!res) return "unreachable";
	const d = (await res.json().catch(() => null)) as {
		error?: VoiceErrorKind;
	} | null;
	return d?.error ?? "unreachable";
}

export class HybridSpeech implements SpeechEngine {
	private token = 0;
	private aborter: AbortController | null = null;

	constructor(private browser: BrowserSpeech) {
		if (typeof window !== "undefined") void loadVoiceSettings();
	}

	support(): Support {
		const b = this.browser.support();
		const paid =
			typeof navigator !== "undefined" &&
			Boolean(navigator.mediaDevices) &&
			(["hi", "te", "kn", "en"] as Language[]).some(
				(l) => current("listen", l).provider !== "browser",
			);
		return { ...b, recognition: b.recognition || paid };
	}

	hasVoice(language: Language): boolean {
		return (
			current("speak", language).provider !== "browser" ||
			this.browser.hasVoice(language)
		);
	}

	listen(language: Language, h: ListenHandlers): () => void {
		const first = current("listen", language).provider;
		if (first === "browser") return this.browser.listen(language, h);

		let stopRec: (() => void) | null = null;
		let cancelled = false;
		void (async () => {
			let blob: Blob | null = null;
			let hint: string | undefined;
			const fake = (window as TestWindow).__bbvFakeHeard;
			if (Array.isArray(fake)) {
				// Tests: the fake provider "hears" the queued sentence; no microphone needed.
				h.onStart?.();
				hint = fake.shift();
				await new Promise((r) => setTimeout(r, 60));
				blob = hint ? silentWav() : null;
			} else {
				let stream: MediaStream;
				try {
					stream = await openMic();
				} catch (e) {
					h.onError(e instanceof MicError ? e.kind : "other");
					h.onEnd();
					return;
				}
				if (cancelled) {
					for (const t of stream.getTracks()) t.stop();
					h.onEnd();
					return;
				}
				h.onStart?.();
				// A streaming provider shows the words as they come (BBV-68).
				const live = provider(first).listen?.streaming
					? new LiveStream(first, language, (w) => h.onInterim(w))
					: null;
				const rec = record(stream, {
					onLevel: h.onLevel,
					onSpeechStart: () => h.onSpeech?.(),
					onFrame: live ? (f, rate) => live.send(f, rate) : undefined,
				});
				stopRec = rec.stop;
				blob = await rec.result;
				if (live && blob) {
					const words = await live.finish();
					if (words !== null) {
						recordUsage(first, Math.max(0, blob.size - 44) / 32000, 0);
						if (words.trim()) h.onFinal(words.trim(), 0.9);
						else h.onError("no-speech");
						h.onEnd();
						return;
					}
					// The stream failed: the same recording goes to the batch path below.
				}
				live?.close();
			}
			if (!blob) {
				h.onError("no-speech");
				h.onEnd();
				return;
			}
			const heard = await this.transcribe(blob, language, first, hint);
			if (heard === "again") h.onError("no-speech");
			else if (heard === null) h.onError("provider");
			else if (heard.text.trim())
				h.onFinal(heard.text.trim(), heard.confidence);
			else h.onError("no-speech");
			h.onEnd();
		})();
		return () => {
			cancelled = true;
			stopRec?.();
		};
	}

	/** Try the resolved provider, then the next one with a key; null when only the browser is left. */
	private async transcribe(
		blob: Blob,
		language: Language,
		first: ProviderId,
		hint?: string,
	): Promise<{ text: string; confidence: number } | "again" | null> {
		const tried = new Set<ProviderId>();
		let id = first;
		while (id !== "browser" && !tried.has(id)) {
			tried.add(id);
			const form = new FormData();
			form.append("audio", blob, "speech.wav");
			form.append("provider", id);
			form.append("language", language);
			if (hint) form.append("hint", hint);
			const res = await fetch("/api/speech/transcribe", {
				method: "POST",
				body: form,
			}).catch(() => null);
			if (res?.ok) {
				const d = (await res.json()) as {
					text: string;
					confidence: number | null;
				};
				recordUsage(id, Math.max(0, blob.size - 44) / 32000, 0);
				return { text: d.text ?? "", confidence: d.confidence ?? 0.8 };
			}
			const why = await errorOf(res);
			if (!shouldFallBack(why)) return "again";
			markFailure(id, "listen", language, why);
			id = current("listen", language).provider;
		}
		return null;
	}

	speak(text: string, language: Language, rate = 1): Promise<void> {
		const first = current("speak", language);
		if (first.provider === "browser")
			return this.speakWithBrowser(text, language, rate, "browser", null);
		return this.speakPaid(
			text,
			language,
			rate,
			first.provider,
			first.voice ?? "",
		);
	}

	private async speakPaid(
		text: string,
		language: Language,
		rate: number,
		firstId: ProviderId,
		firstVoice: string,
	): Promise<void> {
		this.cancelSpeech();
		const token = this.token;
		const aborter = new AbortController();
		this.aborter = aborter;
		const parts = sentences(text);
		const meant = firstId;
		let id = firstId;
		let voice = firstVoice;
		let played = false;
		let problem: SpeakProblem | null = null;

		const fetchPart = async (i: number): Promise<Blob> => {
			const res = await fetch("/api/speech/synthesize", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					provider: id,
					language,
					text: parts[i],
					voice,
					rate,
				}),
				signal: aborter.signal,
			}).catch(() => null);
			if (!res?.ok) throw await errorOf(res);
			// Counted when the provider has made the audio: that is what it bills for.
			recordUsage(id, 0, parts[i].length);
			return res.blob();
		};

		let i = 0;
		let next: Promise<Blob> | null = fetchPart(0);
		while (i < parts.length) {
			if (token !== this.token) return;
			let blob: Blob;
			try {
				blob = await (next as Promise<Blob>);
			} catch (why) {
				if (token !== this.token) return;
				let kind = (
					typeof why === "string" ? why : "unreachable"
				) as VoiceErrorKind;
				// Making speech never fails because of the user's audio: move on to the next voice.
				if (kind === "bad_audio") kind = "other";
				problem ??= kind;
				const before = id;
				markFailure(before, "speak", language, kind);
				if (played) {
					// Never switch voice mid-reply: the rest stays as text.
					setSpeakReport({ language, meant, spoke: id, problem });
					return;
				}
				const r = current("speak", language);
				if (r.provider === "browser" || r.provider === before)
					return this.speakWithBrowser(
						parts.slice(i).join(" "),
						language,
						rate,
						meant,
						problem,
					);
				id = r.provider;
				voice = r.voice ?? "";
				next = fetchPart(i);
				continue;
			}
			// Fetch the next sentence while this one plays, so speech flows without gaps.
			next = i + 1 < parts.length ? fetchPart(i + 1) : null;
			next?.catch(() => {});
			const how = await playClip(blob);
			if (token !== this.token) return;
			if (how !== "played") {
				// The audio was made but could not be played here: say so, never stay silent.
				if (how === "blocked")
					setNotice(
						"The browser blocked the sound. Tap anywhere on the page once, then try again.",
					);
				if (played || how === "blocked") {
					setSpeakReport({ language, meant, spoke: null, problem: "blocked" });
					return;
				}
				return this.speakWithBrowser(
					parts.slice(i).join(" "),
					language,
					rate,
					meant,
					"other",
				);
			}
			played = true;
			i++;
		}
		setSpeakReport({ language, meant, spoke: id, problem });
	}

	/** The browser voice as the last resort, saying plainly when this browser has none for the language. */
	private speakWithBrowser(
		text: string,
		language: Language,
		rate: number,
		meant: ProviderId,
		problem: SpeakProblem | null,
	): Promise<void> {
		const has = this.browser.hasVoice(language);
		setSpeakReport({
			language,
			meant,
			spoke: has ? "browser" : null,
			problem: problem ?? (has ? null : "no_browser_voice"),
		});
		return this.browser.speak(text, language, rate);
	}

	cancelSpeech() {
		this.token++;
		this.aborter?.abort();
		this.aborter = null;
		stopClip();
		this.browser.cancelSpeech();
	}
}
