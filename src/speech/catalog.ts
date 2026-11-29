// The one list of voice providers (BBV-51). The settings screen, the resolver and the server all read it,
// so there is no second list to drift. The browser is the default and the free floor: it needs no key.
// Language lists are what each provider's documentation states for our four languages; a provider is only
// offered where it fits. Prices are approximate list prices, for the usage estimate only.
import type { Language } from "@/domain/types";

export type ProviderId =
	| "browser"
	| "sarvam"
	| "google"
	| "azure"
	| "elevenlabs"
	| "openai"
	| "deepgram"
	| "gemini"
	| "fake";

/** One key can serve every kind a provider offers (listening, speaking, live). */
export type KeyFamily = Exclude<ProviderId, "browser">;

export type VoiceKind = "listen" | "speak";

export type Voice = { id: string; name: string };

export type Price = {
	currency: "USD" | "INR";
	/** Per minute of audio listened to. */
	listenPerMin?: number;
	/** Per 1,000 characters spoken. */
	speakPer1k?: number;
	/** Per minute of a Live session. */
	livePerMin?: number;
	source: string;
};

export type ProviderInfo = {
	id: ProviderId;
	name: string;
	/** What it is good at, in one line. */
	blurb: string;
	keyFamily: KeyFamily | null;
	/** Azure also needs the region of the resource. */
	needsRegion?: boolean;
	listen?: { languages: Language[]; streaming: boolean; model: string };
	speak?: { languages: Language[]; voices: Partial<Record<Language, Voice[]>> };
	/** Live voice-to-voice (BBV-74): only for languages it handles well. */
	live?: { languages: Language[]; model: string; voice: string };
	price?: Price;
	signupUrl?: string;
	/** Only offered when the server runs with VOICE_FAKE=1 (tests). */
	testOnly?: boolean;
};

const ALL: Language[] = ["hi", "te", "kn", "en"];

export const CATALOG: ProviderInfo[] = [
	{
		id: "browser",
		name: "Browser",
		blurb:
			"Free, no key. Listening works in Chrome and Edge; voices depend on the device.",
		keyFamily: null,
		listen: { languages: ALL, streaming: true, model: "Web Speech" },
		speak: { languages: ALL, voices: {} },
	},
	{
		id: "sarvam",
		name: "Sarvam AI",
		blurb:
			"Built for Indian languages and Hindi–English mixing; Hindi and Telugu voices.",
		keyFamily: "sarvam",
		listen: { languages: ALL, streaming: false, model: "saarika:v2.5" },
		speak: {
			languages: ALL,
			voices: Object.fromEntries(
				ALL.map((l) => [
					l,
					[
						{ id: "anushka", name: "Anushka (female)" },
						{ id: "vidya", name: "Vidya (female)" },
						{ id: "abhilash", name: "Abhilash (male)" },
						{ id: "karun", name: "Karun (male)" },
					],
				]),
			),
		},
		price: {
			currency: "INR",
			listenPerMin: 0.5,
			speakPer1k: 1.5,
			source: "https://www.sarvam.ai/api-pricing",
		},
		signupUrl: "https://dashboard.sarvam.ai",
	},
	{
		id: "google",
		name: "Google Cloud",
		blurb:
			"Speech-to-Text and Text-to-Speech with voices for all four languages.",
		keyFamily: "google",
		listen: { languages: ALL, streaming: false, model: "latest_long" },
		speak: {
			languages: ALL,
			voices: {
				hi: [
					{ id: "hi-IN-Wavenet-A", name: "Wavenet A (female)" },
					{ id: "hi-IN-Wavenet-B", name: "Wavenet B (male)" },
				],
				te: [
					{ id: "te-IN-Standard-A", name: "Standard A (female)" },
					{ id: "te-IN-Standard-B", name: "Standard B (male)" },
				],
				kn: [
					{ id: "kn-IN-Wavenet-A", name: "Wavenet A (female)" },
					{ id: "kn-IN-Wavenet-B", name: "Wavenet B (male)" },
				],
				en: [
					{ id: "en-IN-Wavenet-A", name: "Wavenet A (female)" },
					{ id: "en-IN-Wavenet-B", name: "Wavenet B (male)" },
				],
			},
		},
		price: {
			currency: "USD",
			listenPerMin: 0.016,
			speakPer1k: 0.016,
			source: "https://cloud.google.com/speech-to-text/pricing",
		},
		signupUrl: "https://console.cloud.google.com/apis/credentials",
	},
	{
		id: "azure",
		name: "Azure Speech",
		blurb: "Neural voices for Hindi, Telugu and Indian English.",
		keyFamily: "azure",
		needsRegion: true,
		listen: { languages: ALL, streaming: false, model: "short audio" },
		speak: {
			languages: ALL,
			voices: {
				hi: [
					{ id: "hi-IN-SwaraNeural", name: "Swara (female)" },
					{ id: "hi-IN-MadhurNeural", name: "Madhur (male)" },
				],
				te: [
					{ id: "te-IN-ShrutiNeural", name: "Shruti (female)" },
					{ id: "te-IN-MohanNeural", name: "Mohan (male)" },
				],
				kn: [
					{ id: "kn-IN-SapnaNeural", name: "Sapna (female)" },
					{ id: "kn-IN-GaganNeural", name: "Gagan (male)" },
				],
				en: [
					{ id: "en-IN-NeerjaNeural", name: "Neerja (female)" },
					{ id: "en-IN-PrabhatNeural", name: "Prabhat (male)" },
				],
			},
		},
		price: {
			currency: "USD",
			listenPerMin: 0.017,
			speakPer1k: 0.015,
			source:
				"https://azure.microsoft.com/pricing/details/cognitive-services/speech-services/",
		},
		signupUrl: "https://portal.azure.com",
	},
	{
		id: "elevenlabs",
		name: "ElevenLabs",
		blurb: "Very natural voices for Hindi and English.",
		keyFamily: "elevenlabs",
		speak: {
			languages: ["hi", "en"],
			voices: {
				hi: [
					{ id: "21m00Tcm4TlvDq8ikWAM", name: "Rachel (female)" },
					{ id: "pNInz6obpgDQGcFmaJgB", name: "Adam (male)" },
				],
				en: [
					{ id: "21m00Tcm4TlvDq8ikWAM", name: "Rachel (female)" },
					{ id: "pNInz6obpgDQGcFmaJgB", name: "Adam (male)" },
				],
			},
		},
		price: {
			currency: "USD",
			speakPer1k: 0.18,
			source: "https://elevenlabs.io/pricing",
		},
		signupUrl: "https://elevenlabs.io/app/settings/api-keys",
	},
	{
		id: "openai",
		name: "OpenAI",
		blurb:
			"Accurate transcription of Hindi and English speech, and Live voice-to-voice.",
		keyFamily: "openai",
		live: { languages: ["hi", "en"], model: "gpt-realtime", voice: "marin" },
		listen: {
			languages: ALL,
			streaming: false,
			model: "gpt-4o-mini-transcribe",
		},
		price: {
			currency: "USD",
			listenPerMin: 0.003,
			livePerMin: 0.06,
			source: "https://openai.com/api/pricing/",
		},
		signupUrl: "https://platform.openai.com/api-keys",
	},
	{
		id: "deepgram",
		name: "Deepgram",
		blurb: "Fast transcription of English and Hindi.",
		keyFamily: "deepgram",
		listen: { languages: ["hi", "en"], streaming: true, model: "nova-2" },
		price: {
			currency: "USD",
			listenPerMin: 0.0043,
			source: "https://deepgram.com/pricing",
		},
		signupUrl: "https://console.deepgram.com",
	},
	{
		id: "gemini",
		name: "Google Gemini",
		blurb:
			"One key for listening, natural Hindi, Telugu and English voices, and Live voice-to-voice.",
		keyFamily: "gemini",
		listen: {
			languages: ALL,
			streaming: false,
			model: "gemini-3.5-transcribe",
		},
		speak: {
			languages: ALL,
			voices: Object.fromEntries(
				ALL.map((l) => [
					l,
					[
						{ id: "Kore", name: "Kore (firm)" },
						{ id: "Sulafat", name: "Sulafat (warm)" },
						{ id: "Achird", name: "Achird (friendly)" },
						{ id: "Charon", name: "Charon (informative)" },
						{ id: "Puck", name: "Puck (upbeat)" },
						{ id: "Aoede", name: "Aoede (breezy)" },
					],
				]),
			),
		},
		live: {
			languages: ALL,
			model: "gemini-3.8-live",
			voice: "Kore",
		},
		price: {
			currency: "USD",
			listenPerMin: 0.006,
			speakPer1k: 0.02,
			livePerMin: 0.03,
			source: "https://ai.google.dev/gemini-api/docs/pricing",
		},
		signupUrl: "https://aistudio.google.com/apikey",
	},
	{
		id: "fake",
		name: "Test provider",
		blurb: "For automated tests only.",
		keyFamily: "fake",
		listen: { languages: ALL, streaming: false, model: "fake" },
		speak: {
			languages: ALL,
			voices: Object.fromEntries(
				ALL.map((l) => [l, [{ id: "fake-voice", name: "Test voice" }]]),
			),
		},
		testOnly: true,
	},
];

export function provider(id: ProviderId): ProviderInfo {
	const p = CATALOG.find((x) => x.id === id);
	if (!p) throw new Error(`Unknown voice provider: ${id}`);
	return p;
}

export function supports(
	id: ProviderId,
	kind: VoiceKind,
	language: Language,
): boolean {
	return provider(id)[kind]?.languages.includes(language) ?? false;
}

/** The voices a provider offers for a language; the first is the default. */
export function voicesFor(id: ProviderId, language: Language): Voice[] {
	return provider(id).speak?.voices[language] ?? [];
}

/** Environment variables a server can set for each key family (BBV-53). */
export const KEY_ENV: Record<KeyFamily, { key: string; region?: string }> = {
	sarvam: { key: "SARVAM_API_KEY" },
	google: { key: "GOOGLE_SPEECH_API_KEY" },
	azure: { key: "AZURE_SPEECH_KEY", region: "AZURE_SPEECH_REGION" },
	elevenlabs: { key: "ELEVENLABS_API_KEY" },
	openai: { key: "OPENAI_API_KEY" },
	deepgram: { key: "DEEPGRAM_API_KEY" },
	gemini: { key: "GEMINI_API_KEY" },
	fake: { key: "FAKE_VOICE_KEY" },
};
