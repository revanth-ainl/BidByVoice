// The test provider (VOICE_FAKE=1 only): hears the hint it is given and speaks a short silence. A key of
// the form "fail:<kind>" makes every call fail with that class, to test fallback without a real provider.
import { VoiceError, type VoiceErrorKind } from "../../errors";
import type { ListenAdapter, SpeakAdapter } from "../types";

function failIfAsked(key: string) {
	const m = /^fail:([a-z_]+)$/.exec(key);
	if (m) throw new VoiceError(m[1] as VoiceErrorKind);
}

/** A short WAV of silence: 16 kHz mono, 0.15 s. */
function silence(): ArrayBuffer {
	const samples = 2400;
	const buf = new ArrayBuffer(44 + samples * 2);
	const v = new DataView(buf);
	const text = (o: number, s: string) => {
		for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
	};
	text(0, "RIFF");
	v.setUint32(4, 36 + samples * 2, true);
	text(8, "WAVE");
	text(12, "fmt ");
	v.setUint32(16, 16, true);
	v.setUint16(20, 1, true);
	v.setUint16(22, 1, true);
	v.setUint32(24, 16000, true);
	v.setUint32(28, 32000, true);
	v.setUint16(32, 2, true);
	v.setUint16(34, 16, true);
	text(36, "data");
	v.setUint32(40, samples * 2, true);
	return buf;
}

export const fakeListen: ListenAdapter = {
	async transcribe({ creds, hint }) {
		failIfAsked(creds.key);
		return { text: hint ?? "", confidence: 0.95 };
	},
};

export const fakeSpeak: SpeakAdapter = {
	async synthesize({ creds }) {
		failIfAsked(creds.key);
		return { audio: silence(), contentType: "audio/wav" };
	},
};
