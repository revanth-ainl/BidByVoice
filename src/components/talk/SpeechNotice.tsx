"use client";
// What is wrong with speech in this browser, in plain words, with the way forward (F13).
import Link from "next/link";
import { useEffect, useState } from "react";
import { LANGUAGE_LABEL, type Language } from "@/domain/types";
import type { SpeechErrorKind, Support } from "@/speech/engine";
import { clearNotice, useVoiceSettings } from "@/speech/settings";
import { clearError, getEngine } from "@/speech/voice";
import { IconQuestion, IconSpeaker, IconX } from "../icons";

const MESSAGES: Record<SpeechErrorKind, { title: string; body: string }> = {
	"not-allowed": {
		title: "The microphone is blocked",
		body: "Allow the microphone for this site (the icon at the left of the address bar), then tap the mic again. Or use the sample sentences below.",
	},
	"no-microphone": {
		title: "No microphone found",
		body: "Connect a microphone and tap the mic again, or use the sample sentences below.",
	},
	network: {
		title: "The speech service could not be reached",
		body: "Chrome and Edge turn speech into text with an online service. Check the internet connection, or use the sample sentences below.",
	},
	"no-speech": {
		title: "Nothing was heard",
		body: "Tap the mic and speak a little closer to the microphone.",
	},
	unsupported: {
		title: "This browser cannot listen",
		body: "Speech recognition works in Chrome and Edge. In this browser, use the sample sentences below; everything else works the same.",
	},
	insecure: {
		title: "Listening needs a secure address",
		body: "Open the app on localhost or an https:// address to use the microphone. The sample sentences below work here.",
	},
	aborted: { title: "Stopped", body: "" },
	provider: {
		title: "Please say that again",
		body: "The paid listening service didn't answer, so it switched to the browser. Tap the mic and say it again.",
	},
	other: {
		title: "Something went wrong with listening",
		body: "Tap the mic to try again, or use the sample sentences below.",
	},
};

export function SpeechNotice({
	error,
	language,
}: {
	error: SpeechErrorKind | null;
	language: Language;
}) {
	const paid = useVoiceSettings();
	const [support, setSupport] = useState<Support | null>(null);
	const [voiceMissing, setVoiceMissing] = useState(false);

	useEffect(() => {
		const e = getEngine();
		setSupport(e.support());
		// Voices load a moment after the page; check again shortly.
		const check = () =>
			setVoiceMissing(e.support().synthesis && !e.hasVoice(language));
		check();
		const id = window.setTimeout(check, 1200);
		return () => window.clearTimeout(id);
	}, [language]);

	const standing: SpeechErrorKind | null = support
		? !support.recognition
			? "unsupported"
			: !support.secure
				? "insecure"
				: null
		: null;
	const kind = error && error !== "aborted" ? error : standing;

	if (!kind && !voiceMissing && !paid.notice) return null;

	return (
		<div className="space-y-2">
			{kind && (
				<div
					role="alert"
					className="flex gap-3 rounded-2xl bg-warn-soft p-4 text-sm"
				>
					<IconQuestion className="mt-0.5 size-5 shrink-0 text-warn" />
					<div className="flex-1">
						<p className="font-medium text-ink">{MESSAGES[kind].title}</p>
						<p className="mt-1 text-muted">{MESSAGES[kind].body}</p>
					</div>
					{error && (
						<button
							type="button"
							onClick={clearError}
							className="grid size-7 place-items-center rounded-lg text-muted hover:bg-card"
							aria-label="Dismiss"
						>
							<IconX className="size-4" />
						</button>
					)}
				</div>
			)}
			{paid.notice && (
				<p
					className="flex items-start gap-2 px-1 text-[13px] text-muted"
					role="status"
				>
					<IconSpeaker className="mt-0.5 size-4 shrink-0 text-warn" />
					<span className="flex-1">
						{paid.notice}{" "}
						<Link
							href="/voice"
							className="font-medium text-voice hover:underline"
						>
							Voice settings
						</Link>
					</span>
					<button
						type="button"
						onClick={clearNotice}
						className="grid size-6 place-items-center rounded-md text-muted hover:bg-fill"
						aria-label="Dismiss voice notice"
					>
						<IconX className="size-3.5" />
					</button>
				</p>
			)}
			{voiceMissing && (
				<p className="flex items-start gap-2 px-1 text-[13px] text-muted">
					<IconSpeaker className="mt-0.5 size-4 shrink-0" />
					This browser has no {LANGUAGE_LABEL[language]} voice, so replies are
					shown as text. Listening still works.
				</p>
			)}
		</div>
	);
}
