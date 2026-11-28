// What every paid provider adapter does on the server (BBV-51). Keys arrive here and never leave the server.
import type { Language } from "@/domain/types";

export type Creds = { key: string; region?: string | null };

export type TranscribeInput = {
	/** One utterance: 16 kHz, mono, 16-bit PCM WAV. */
	audio: ArrayBuffer;
	language: Language;
	creds: Creds;
	signal: AbortSignal;
	/** Test provider only: the sentence to "hear". */
	hint?: string;
};

export type Transcript = { text: string; confidence: number | null };

export type SynthesizeInput = {
	text: string;
	language: Language;
	/** A voice id from the catalog. */
	voice: string;
	/** 1 is normal; lower after "dheere bolo". */
	rate: number;
	creds: Creds;
	signal: AbortSignal;
};

export type Audio = { audio: ArrayBuffer; contentType: string };

export type ListenAdapter = {
	transcribe(input: TranscribeInput): Promise<Transcript>;
};

export type SpeakAdapter = {
	synthesize(input: SynthesizeInput): Promise<Audio>;
};
