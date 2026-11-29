// Which adapter serves each provider and kind. The browser has none: it runs in the browser itself.
import type { ProviderId } from "../catalog";
import { azureListen, azureSpeak } from "./providers/azure";
import { deepgramListen } from "./providers/deepgram";
import { elevenlabsSpeak } from "./providers/elevenlabs";
import { fakeListen, fakeSpeak } from "./providers/fake";
import { geminiListen, geminiSpeak } from "./providers/gemini";
import { googleListen, googleSpeak } from "./providers/google";
import { openaiListen } from "./providers/openai";
import { sarvamListen, sarvamSpeak } from "./providers/sarvam";
import type { ListenAdapter, SpeakAdapter } from "./types";

export const LISTEN: Partial<Record<ProviderId, ListenAdapter>> = {
	sarvam: sarvamListen,
	google: googleListen,
	azure: azureListen,
	openai: openaiListen,
	deepgram: deepgramListen,
	gemini: geminiListen,
	fake: fakeListen,
};

export const SPEAK: Partial<Record<ProviderId, SpeakAdapter>> = {
	sarvam: sarvamSpeak,
	google: googleSpeak,
	azure: azureSpeak,
	elevenlabs: elevenlabsSpeak,
	gemini: geminiSpeak,
	fake: fakeSpeak,
};

/** The test provider is only offered when the server runs with VOICE_FAKE=1. */
export function fakeEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
	return env.VOICE_FAKE === "1";
}
