"use client";
// Recording one utterance for a paid listening provider (BBV-55): the microphone through an AudioWorklet,
// a level meter, the end of speech after about 1.5 s of silence, and a 16 kHz mono WAV every provider takes.

export type RecordOptions = {
	/** 0..1, for the level meter. */
	onLevel?: (level: number) => void;
	onSpeechStart?: () => void;
	/** Every audio frame as it arrives, for streaming providers (BBV-68). */
	onFrame?: (frame: Float32Array, sampleRate: number) => void;
	silenceMs?: number;
	/** Give up when nothing is said for this long. */
	noSpeechMs?: number;
	maxMs?: number;
};

export type Recording = {
	/** Resolves with the WAV, or null when nothing was said. */
	result: Promise<Blob | null>;
	stop: () => void;
	cancel: () => void;
};

const WORKLET = `class Tap extends AudioWorkletProcessor {
  process(inputs) { const ch = inputs[0] && inputs[0][0]; if (ch) this.port.postMessage(ch.slice(0)); return true; }
}
registerProcessor("bbv-tap", Tap);`;

export class MicError extends Error {
	constructor(
		readonly kind: "not-allowed" | "no-microphone" | "insecure" | "other",
	) {
		super(kind);
	}
}

export async function openMic(): Promise<MediaStream> {
	if (!navigator.mediaDevices?.getUserMedia) throw new MicError("insecure");
	try {
		return await navigator.mediaDevices.getUserMedia({
			audio: {
				channelCount: 1,
				echoCancellation: true,
				noiseSuppression: true,
				autoGainControl: true,
			},
		});
	} catch (e) {
		const name = (e as DOMException)?.name;
		if (name === "NotAllowedError" || name === "SecurityError")
			throw new MicError("not-allowed");
		if (name === "NotFoundError" || name === "OverconstrainedError")
			throw new MicError("no-microphone");
		throw new MicError("other");
	}
}

export function record(stream: MediaStream, o: RecordOptions = {}): Recording {
	const silenceMs = o.silenceMs ?? 1500;
	const noSpeechMs = o.noSpeechMs ?? 6000;
	const maxMs = o.maxMs ?? 20000;
	const chunks: Float32Array[] = [];
	let ctx: AudioContext | null = null;
	let finished = false;
	let resolveFn: (b: Blob | null) => void = () => {};
	const result = new Promise<Blob | null>((r) => {
		resolveFn = r;
	});

	let started = 0;
	let speaking = false;
	let lastVoice = 0;
	let floor = 0.01;
	let rate = 48000;

	const finish = (keep: boolean) => {
		if (finished) return;
		finished = true;
		for (const t of stream.getTracks()) t.stop();
		void ctx?.close().catch(() => {});
		o.onLevel?.(0);
		resolveFn(keep && speaking ? wav(chunks, rate) : null);
	};

	(async () => {
		try {
			ctx = new AudioContext();
			rate = ctx.sampleRate;
			const url = URL.createObjectURL(
				new Blob([WORKLET], { type: "text/javascript" }),
			);
			await ctx.audioWorklet.addModule(url);
			URL.revokeObjectURL(url);
			const src = ctx.createMediaStreamSource(stream);
			const tap = new AudioWorkletNode(ctx, "bbv-tap");
			src.connect(tap);
			started = performance.now();
			tap.port.onmessage = (e: MessageEvent<Float32Array>) => {
				if (finished) return;
				const frame = e.data;
				chunks.push(frame);
				o.onFrame?.(frame, rate);
				let sum = 0;
				for (let i = 0; i < frame.length; i++) sum += frame[i] * frame[i];
				const rms = Math.sqrt(sum / frame.length);
				const now = performance.now();
				// Learn the room's noise floor for the first 300 ms, then speech is clearly above it.
				if (now - started < 300) floor = Math.max(floor * 0.9, rms);
				const threshold = Math.max(0.015, floor * 3);
				o.onLevel?.(Math.min(1, rms / (threshold * 4)));
				if (rms > threshold) {
					if (!speaking) o.onSpeechStart?.();
					speaking = true;
					lastVoice = now;
				}
				if (speaking && now - lastVoice > silenceMs) finish(true);
				else if (!speaking && now - started > noSpeechMs) finish(false);
				else if (now - started > maxMs) finish(true);
			};
		} catch {
			finish(false);
		}
	})();

	return {
		result,
		stop: () => {
			// A tap means "that's all": keep what was said, even if the meter missed the start.
			speaking = speaking || chunks.length > 0;
			finish(true);
		},
		cancel: () => finish(false),
	};
}

/** Join the frames, resample to 16 kHz mono and wrap as 16-bit PCM WAV. */
export function wav(
	chunks: Float32Array[],
	fromRate: number,
	toRate = 16000,
): Blob {
	const total = chunks.reduce((n, c) => n + c.length, 0);
	const input = new Float32Array(total);
	let o = 0;
	for (const c of chunks) {
		input.set(c, o);
		o += c.length;
	}
	const ratio = fromRate / toRate;
	const length = Math.floor(total / ratio);
	const pcm = new Int16Array(length);
	for (let i = 0; i < length; i++) {
		// Average the samples that fall into this output sample (a simple low-pass).
		const start = Math.floor(i * ratio);
		const end = Math.min(total, Math.floor((i + 1) * ratio));
		let s = 0;
		for (let j = start; j < end; j++) s += input[j];
		const v = Math.max(-1, Math.min(1, s / Math.max(1, end - start)));
		pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
	}
	const buf = new ArrayBuffer(44 + pcm.byteLength);
	const view = new DataView(buf);
	const text = (at: number, s: string) => {
		for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i));
	};
	text(0, "RIFF");
	view.setUint32(4, 36 + pcm.byteLength, true);
	text(8, "WAVE");
	text(12, "fmt ");
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, 1, true);
	view.setUint32(24, toRate, true);
	view.setUint32(28, toRate * 2, true);
	view.setUint16(32, 2, true);
	view.setUint16(34, 16, true);
	text(36, "data");
	view.setUint32(40, pcm.byteLength, true);
	new Int16Array(buf, 44).set(pcm);
	return new Blob([buf], { type: "audio/wav" });
}

/** One frame as 16 kHz 16-bit PCM, for streaming. */
export function pcm16(
	frame: Float32Array,
	fromRate: number,
	toRate = 16000,
): Int16Array {
	const ratio = fromRate / toRate;
	const length = Math.floor(frame.length / ratio);
	const out = new Int16Array(length);
	for (let i = 0; i < length; i++) {
		const start = Math.floor(i * ratio);
		const end = Math.min(frame.length, Math.floor((i + 1) * ratio));
		let s = 0;
		for (let j = start; j < end; j++) s += frame[j];
		const v = Math.max(-1, Math.min(1, s / Math.max(1, end - start)));
		out[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
	}
	return out;
}

/** Headphones are plugged in, judging by the output device names (shown once the mic is allowed). */
export async function headphonesInUse(): Promise<boolean> {
	try {
		const devices = await navigator.mediaDevices.enumerateDevices();
		return devices.some(
			(d) =>
				d.kind === "audiooutput" &&
				/head(phone|set)|earbud|earphone|airpods|buds|bluetooth/i.test(d.label),
		);
	} catch {
		return false;
	}
}

/**
 * Barge-in (BBV-69): watch the microphone while a reply plays and call back when the user starts speaking.
 * The echo guard: the first `graceMs` learn how loud the reply itself sounds in the mic, and speech must then
 * stay clearly above that for `holdMs` before it counts.
 */
export function watchForSpeech(
	stream: MediaStream,
	onSpeech: () => void,
	{ graceMs = 600, holdMs = 300 }: { graceMs?: number; holdMs?: number } = {},
): () => void {
	const ctx = new AudioContext();
	const src = ctx.createMediaStreamSource(stream);
	const analyser = ctx.createAnalyser();
	analyser.fftSize = 1024;
	src.connect(analyser);
	const buf = new Float32Array(analyser.fftSize);
	const started = performance.now();
	let floor = 0.01;
	let above = 0;
	let stopped = false;
	const stop = () => {
		if (stopped) return;
		stopped = true;
		window.clearInterval(timer);
		for (const t of stream.getTracks()) t.stop();
		void ctx.close().catch(() => {});
	};
	const timer = window.setInterval(() => {
		analyser.getFloatTimeDomainData(buf);
		let sum = 0;
		for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
		const rms = Math.sqrt(sum / buf.length);
		const now = performance.now();
		if (now - started < graceMs) {
			floor = Math.max(floor, rms);
			return;
		}
		if (rms > Math.max(0.04, floor * 3)) {
			above += 50;
			if (above >= holdMs) {
				stop();
				onSpeech();
			}
		} else above = Math.max(0, above - 50);
	}, 50);
	return stop;
}

/** Every microphone frame until stopped, for a continuous Live session (BBV-74). */
export async function captureFrames(
	stream: MediaStream,
	onFrame: (frame: Float32Array, sampleRate: number) => void,
): Promise<() => void> {
	const ctx = new AudioContext();
	const url = URL.createObjectURL(
		new Blob([WORKLET], { type: "text/javascript" }),
	);
	await ctx.audioWorklet.addModule(url);
	URL.revokeObjectURL(url);
	const src = ctx.createMediaStreamSource(stream);
	const tap = new AudioWorkletNode(ctx, "bbv-tap");
	src.connect(tap);
	tap.port.onmessage = (e: MessageEvent<Float32Array>) =>
		onFrame(e.data, ctx.sampleRate);
	return () => {
		tap.port.onmessage = null;
		void ctx.close().catch(() => {});
	};
}
