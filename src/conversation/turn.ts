"use client";
// One turn of the conversation, from any screen (voice everywhere): what was heard, tapped or typed goes to
// the engine, the answer is added to the conversation and spoken, and the mic listens again when it should.
// Talk, the floating mic, the voice sheet and the tender panel all use this one path.
import type { ActivitySource, Language } from "@/domain/types";
import { detectLanguage, listenLanguage } from "@/language/detect";
import type { SampleKey } from "@/language/samples";
import {
	afterReply,
	done,
	getVoice,
	listen,
	loadHandsFree,
	onHeard,
	onLiveTurn,
	setHandsFree,
	setRate,
	speak,
	stopLive,
	stopSpeaking,
} from "@/speech/voice";
import { getState, setLanguage } from "@/state/store";
import { respond, sampleText } from "./engine";
import { addMessage, clearMessages } from "./messages";
import { markSpoken } from "./spoken";

/** The language to listen in now: the one chosen. */
export function listenIn(): Language {
	return listenLanguage(getState().languages);
}

export async function runTurn(
	text: string,
	source: ActivitySource,
	confidence = 1,
): Promise<string> {
	const clean = text.trim();
	// A Live turn (BBV-75): our engine answers; the Live voice speaks it, so nothing is spoken here.
	const live = source === "live";
	if (!clean) {
		done();
		return "";
	}
	if (source === "voice" || live) markSpoken();
	const s = getState();
	const lang = detectLanguage(clean, s.languages);
	if (lang !== s.language) setLanguage(lang);
	addMessage({
		who: "you",
		text: clean,
		language: lang,
		source,
		tenders: [],
		suggest: [],
	});
	const { intent, reply } = respond(clean, confidence, source);
	if (intent.type === "stop") {
		setHandsFree(false);
		stopSpeaking();
		if (live) stopLive();
		done();
		return "";
	}
	if (intent.type === "slower") setRate(getVoice().rate - 0.15);
	if (!reply.text) {
		done();
		return "";
	}
	if (reply.reset) clearMessages();
	addMessage({
		who: "app",
		text: reply.text,
		language: lang,
		tenders: reply.tenders,
		suggest: reply.suggest,
		confirm: reply.confirm,
		display: reply.display,
		numberFrom: reply.numberFrom,
		choices: reply.choices,
	});
	if (live) return reply.text;
	if (reply.speak) await speak(reply.text, lang);
	else done();
	// A read-back or a question: listen for the answer without another tap (F17), when speaking.
	if (source === "voice" && (reply.confirm || reply.choices.length > 0))
		listen(listenIn());
	// Hands-free: listen for the next sentence after every answer (task 31).
	else afterReply(listenIn());
	return reply.text;
}

/** Tap a sample sentence: it runs exactly as if spoken (F13). */
export function tapSample(key: SampleKey) {
	stopSpeaking();
	void runTurn(sampleText(key, getState().language), "tapped");
}

let wired = false;

/** Once per page load: every sentence the mic hears, and every Live turn, runs through runTurn. */
export function wireVoice() {
	if (wired || typeof window === "undefined") return;
	wired = true;
	onHeard((t, c) => {
		void runTurn(t, "voice", c);
	});
	onLiveTurn((t) => runTurn(t, "live", 1));
	loadHandsFree();
}
