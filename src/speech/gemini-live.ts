"use client";
// A Live session with Google Gemini (BBV-74–76) over the Live API's WebSocket, opened with a single-use token
// our server minted, so the real key never reaches this page. Microphone audio goes up as 16 kHz PCM; the
// model's voice comes back as 24 kHz PCM and is played without gaps. As with OpenAI, every turn goes through
// the bidbyvoice tool to our own engine, and the model says our reply word for word.
import type { Language } from "@/domain/types";
import type { ProviderId } from "./catalog";
import type { VoiceErrorKind } from "./errors";
import type { LiveCallbacks, LiveEnd, LiveTransport } from "./realtime";
import { captureFrames, openMic, pcm16 } from "./recorder";

type ServerMessage = {
	setupComplete?: unknown;
	goAway?: unknown;
	toolCall?: {
		functionCalls?: Array<{
			id?: string;
			name?: string;
			args?: { utterance?: unknown };
		}>;
	};
	serverContent?: {
		modelTurn?: {
			parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }>;
		};
		inputTranscription?: { text?: string };
		turnComplete?: boolean;
		interrupted?: boolean;
	};
};

function toBase64(bytes: Uint8Array): string {
	let s = "";
	for (let i = 0; i < bytes.length; i += 0x8000)
		s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	return btoa(s);
}

function fromBase64(b64: string): Uint8Array {
	const s = atob(b64);
	const out = new Uint8Array(s.length);
	for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
	return out;
}

export class GeminiLive implements LiveTransport {
	private ws: WebSocket | null = null;
	private stream: MediaStream | null = null;
	private stopCapture: (() => void) | null = null;
	private out: AudioContext | null = null;
	private playing: AudioBufferSourceNode[] = [];
	private nextAt = 0;
	private timer: number | null = null;
	private started = 0;
	private turns = 0;
	private ended = false;
	private heard = "";

	constructor(private cb: LiveCallbacks) {}

	async start(id: ProviderId, languages: Language[], maxMinutes: number) {
		this.started = Date.now();
		const res = await fetch("/api/realtime/session", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ provider: id, languages }),
		}).catch(() => null);
		if (!res?.ok) {
			const d = (await res?.json().catch(() => null)) as {
				error?: VoiceErrorKind;
			} | null;
			return this.end(d?.error ?? "unreachable");
		}
		const { wsUrl, setup } = (await res.json()) as {
			wsUrl: string;
			setup: unknown;
		};
		try {
			this.stream = await openMic();
		} catch {
			return this.end("other");
		}
		if (this.ended) return this.cleanup();
		this.out = new AudioContext({ sampleRate: 24000 });

		let ws: WebSocket;
		try {
			ws = new WebSocket(wsUrl);
		} catch {
			return this.end("unreachable");
		}
		this.ws = ws;
		ws.onopen = () => ws.send(JSON.stringify({ setup }));
		ws.onerror = () => this.end("unreachable");
		ws.onclose = (e) => {
			// 1008: policy (an expired or refused token); anything else unexpected is a lost connection.
			if (!this.ended) this.end(e.code === 1008 ? "bad_key" : "unreachable");
		};
		ws.onmessage = async (e) => {
			const text =
				typeof e.data === "string" ? e.data : await (e.data as Blob).text();
			let m: ServerMessage;
			try {
				m = JSON.parse(text) as ServerMessage;
			} catch {
				return;
			}
			void this.onMessage(m);
		};
		// Cost guard: a session never runs past the chosen number of minutes.
		this.timer = window.setTimeout(
			() => this.end("limit"),
			maxMinutes * 60_000,
		);
	}

	private send(message: unknown) {
		if (this.ws?.readyState === WebSocket.OPEN)
			this.ws.send(JSON.stringify(message));
	}

	private async onMessage(m: ServerMessage) {
		if (m.setupComplete !== undefined && this.stream && !this.stopCapture) {
			this.stopCapture = await captureFrames(this.stream, (frame, rate) => {
				const pcm = pcm16(frame, rate);
				this.send({
					realtimeInput: {
						audio: {
							data: toBase64(new Uint8Array(pcm.buffer)),
							mimeType: "audio/pcm;rate=16000",
						},
					},
				});
			});
			this.cb.onState("listening");
			return;
		}
		if (m.goAway !== undefined) return this.end("unreachable");
		for (const call of m.toolCall?.functionCalls ?? []) await this.tool(call);
		const c = m.serverContent;
		if (!c) return;
		if (c.interrupted) {
			// The user spoke over the reply: stop it at once.
			this.silence();
			this.cb.onState("listening");
		}
		if (c.inputTranscription?.text) {
			this.heard += c.inputTranscription.text;
			this.cb.onHeard(this.heard);
		}
		for (const part of c.modelTurn?.parts ?? []) {
			const data = part.inlineData?.data;
			if (data && part.inlineData?.mimeType?.startsWith("audio/pcm"))
				this.play(data);
		}
		if (c.turnComplete) {
			this.heard = "";
			const wait = Math.max(
				0,
				(this.nextAt - (this.out?.currentTime ?? 0)) * 1000,
			);
			window.setTimeout(() => {
				if (!this.ended) this.cb.onState("listening");
			}, wait);
		}
	}

	/** The model's only way to act: hand the user's words to our engine and say our reply. */
	private async tool(call: {
		id?: string;
		name?: string;
		args?: { utterance?: unknown };
	}) {
		if (call.name !== "bidbyvoice") return;
		this.cb.onState("understanding");
		const utterance = String(call.args?.utterance ?? "").trim();
		const say = utterance ? await this.cb.onTurn(utterance) : "";
		if (this.ended) return;
		this.turns++;
		this.send({
			toolResponse: {
				functionResponses: [
					{ id: call.id, name: call.name, response: { say } },
				],
			},
		});
	}

	/** Queue 24 kHz 16-bit PCM so chunks play back to back. */
	private play(b64: string) {
		const ctx = this.out;
		if (!ctx) return;
		const bytes = fromBase64(b64);
		const samples = new Int16Array(
			bytes.buffer,
			bytes.byteOffset,
			Math.floor(bytes.length / 2),
		);
		const buffer = ctx.createBuffer(1, samples.length, 24000);
		const ch = buffer.getChannelData(0);
		for (let i = 0; i < samples.length; i++) ch[i] = samples[i] / 0x8000;
		const src = ctx.createBufferSource();
		src.buffer = buffer;
		src.connect(ctx.destination);
		this.nextAt = Math.max(this.nextAt, ctx.currentTime);
		src.start(this.nextAt);
		this.nextAt += buffer.duration;
		this.playing.push(src);
		src.onended = () => {
			this.playing = this.playing.filter((s) => s !== src);
		};
		this.cb.onState("speaking");
	}

	private silence() {
		for (const s of this.playing) {
			try {
				s.stop();
			} catch {
				// Already stopped.
			}
		}
		this.playing = [];
		this.nextAt = this.out?.currentTime ?? 0;
	}

	stop() {
		this.end("stopped");
	}

	private end(why: LiveEnd) {
		if (this.ended) return;
		this.ended = true;
		this.cleanup();
		this.cb.onEnd(why, this.turns, (Date.now() - this.started) / 1000);
	}

	private cleanup() {
		if (this.timer) window.clearTimeout(this.timer);
		this.stopCapture?.();
		this.silence();
		if (this.ws && this.ws.readyState <= WebSocket.OPEN) this.ws.close();
		for (const t of this.stream?.getTracks() ?? []) t.stop();
		void this.out?.close().catch(() => {});
		this.ws = null;
		this.stream = null;
		this.out = null;
	}
}
