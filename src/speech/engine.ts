// Speech in and out through the browser (task 43, default mode, no key).
// Hearing: the browser's speech recognition (Chrome and Edge; it uses the browser's online speech service).
// Speaking: the browser's voices. BidByVoice itself never stores or sends audio.
import { LANGUAGE_TAG, type Language } from "@/domain/types";

export type SpeechErrorKind =
	| "not-allowed"
	| "no-microphone"
	| "network"
	| "no-speech"
	| "unsupported"
	| "insecure"
	| "aborted"
	| "provider"
	| "other";

export type ListenHandlers = {
	onStart?: () => void;
	onSpeech?: () => void;
	onInterim: (text: string) => void;
	onFinal: (text: string, confidence: number) => void;
	onError: (kind: SpeechErrorKind) => void;
	onEnd: () => void;
	/** 0..1 while a paid provider records, for the level meter. */
	onLevel?: (level: number) => void;
};

export type Support = {
	recognition: boolean;
	synthesis: boolean;
	secure: boolean;
};

export interface SpeechEngine {
	support(): Support;
	/** Start listening once; returns a function that stops listening. */
	listen(language: Language, handlers: ListenHandlers): () => void;
	/** Speak and resolve when done (or cancelled). */
	speak(text: string, language: Language, rate?: number): Promise<void>;
	cancelSpeech(): void;
	/** Whether a voice exists for the language in this browser. */
	hasVoice(language: Language): boolean;
}

// The Web Speech API is not in TypeScript's DOM types yet: a minimal shape of what we use.
type RecognitionResult = { transcript: string; confidence: number };
type RecognitionEvent = {
	resultIndex: number;
	results: ArrayLike<ArrayLike<RecognitionResult> & { isFinal: boolean }>;
};
type Recognition = {
	lang: string;
	interimResults: boolean;
	continuous: boolean;
	maxAlternatives: number;
	onstart: (() => void) | null;
	onspeechstart: (() => void) | null;
	onresult: ((e: RecognitionEvent) => void) | null;
	onerror: ((e: { error: string }) => void) | null;
	onend: (() => void) | null;
	start(): void;
	stop(): void;
	abort(): void;
};
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
	if (typeof window === "undefined") return null;
	const w = window as unknown as {
		SpeechRecognition?: RecognitionCtor;
		webkitSpeechRecognition?: RecognitionCtor;
	};
	return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function errorKind(error: string): SpeechErrorKind {
	switch (error) {
		case "not-allowed":
		case "service-not-allowed":
			return "not-allowed";
		case "audio-capture":
			return "no-microphone";
		case "network":
			return "network";
		case "no-speech":
			return "no-speech";
		case "aborted":
			return "aborted";
		case "language-not-supported":
			return "unsupported";
		default:
			return "other";
	}
}

/** Long replies are cut by some browsers after ~15 s: speak them a sentence at a time. */
export function sentences(text: string): string[] {
	return (
		text
			.split(/(?<=[.!?।॥])\s+/u)
			.map((s) => s.trim())
			.filter(Boolean) || [text]
	);
}

export class BrowserSpeech implements SpeechEngine {
	private voices: SpeechSynthesisVoice[] = [];
	private speaking = 0;

	constructor() {
		if (typeof window !== "undefined" && "speechSynthesis" in window) {
			const load = () => {
				this.voices = window.speechSynthesis.getVoices();
			};
			load();
			window.speechSynthesis.addEventListener?.("voiceschanged", load);
		}
	}

	support(): Support {
		const secure =
			typeof window !== "undefined" &&
			(window.isSecureContext || location.hostname === "localhost");
		return {
			recognition: recognitionCtor() !== null,
			synthesis: typeof window !== "undefined" && "speechSynthesis" in window,
			secure,
		};
	}

	listen(language: Language, h: ListenHandlers): () => void {
		const Ctor = recognitionCtor();
		if (!Ctor) {
			h.onError("unsupported");
			h.onEnd();
			return () => {};
		}
		if (!this.support().secure) {
			h.onError("insecure");
			h.onEnd();
			return () => {};
		}
		const rec = new Ctor();
		rec.lang = LANGUAGE_TAG[language];
		rec.interimResults = true;
		rec.continuous = false;
		rec.maxAlternatives = 1;
		let finalSent = false;
		rec.onstart = () => h.onStart?.();
		rec.onspeechstart = () => h.onSpeech?.();
		rec.onresult = (e) => {
			let interim = "";
			for (let i = e.resultIndex; i < e.results.length; i++) {
				const r = e.results[i];
				const alt = r[0];
				if (r.isFinal) {
					finalSent = true;
					// Chrome reports 0 confidence for some languages: treat that as "not given".
					h.onFinal(alt.transcript.trim(), alt.confidence || 0.75);
				} else interim += alt.transcript;
			}
			if (interim && !finalSent) h.onInterim(interim.trim());
		};
		rec.onerror = (e) => h.onError(errorKind(e.error));
		rec.onend = () => h.onEnd();
		try {
			rec.start();
		} catch {
			h.onError("other");
			h.onEnd();
		}
		return () => {
			try {
				rec.stop();
			} catch {
				// Already stopped.
			}
		};
	}

	private voiceFor(language: Language): SpeechSynthesisVoice | null {
		const tag = LANGUAGE_TAG[language].toLowerCase();
		const base = tag.split("-")[0];
		const byTag = this.voices.filter(
			(v) => v.lang.toLowerCase().replace("_", "-") === tag,
		);
		const byBase = this.voices.filter((v) =>
			v.lang.toLowerCase().startsWith(base),
		);
		const pick = (list: SpeechSynthesisVoice[]) =>
			list.find((v) => /google|natural|neural/i.test(v.name)) ??
			list[0] ??
			null;
		return pick(byTag) ?? pick(byBase);
	}

	hasVoice(language: Language): boolean {
		return this.voiceFor(language) !== null;
	}

	speak(text: string, language: Language, rate = 1): Promise<void> {
		if (!this.support().synthesis || !text.trim()) return Promise.resolve();
		const synth = window.speechSynthesis;
		synth.cancel();
		if (!this.voices.length) this.voices = synth.getVoices();
		const voice = this.voiceFor(language);
		const token = ++this.speaking;
		// No voice for this language here: the reply stays as text (the notice on Talk says so). Speaking
		// anyway would read it in a wrong accent, or never finish, and leave the mic waiting.
		if (!voice && this.voices.length) return Promise.resolve();
		const parts = sentences(text);
		return new Promise((resolve) => {
			let i = 0;
			let guard: ReturnType<typeof setTimeout> | null = null;
			const finish = () => {
				if (guard) clearTimeout(guard);
				resolve();
			};
			const next = () => {
				if (guard) clearTimeout(guard);
				if (token !== this.speaking || i >= parts.length) return finish();
				const part = parts[i++];
				const u = new SpeechSynthesisUtterance(part);
				u.lang = voice?.lang ?? LANGUAGE_TAG[language];
				if (voice) u.voice = voice;
				u.rate = rate;
				u.onend = next;
				u.onerror = finish;
				// Some browsers never say a sentence has ended: move on after a generous time.
				guard = setTimeout(next, 4000 + (part.length * 150) / (rate || 1));
				synth.speak(u);
			};
			next();
		});
	}

	cancelSpeech() {
		this.speaking++;
		if (typeof window !== "undefined" && "speechSynthesis" in window)
			window.speechSynthesis.cancel();
	}
}
