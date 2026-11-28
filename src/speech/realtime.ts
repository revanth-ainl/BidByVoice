"use client";
// A Live voice-to-voice session (BBV-74–76). This file: the shared shape, and OpenAI Realtime over WebRTC
// (Gemini Live is in gemini-live.ts). Our server mints a short-lived
// secret, so the real key never reaches this page. The model hears and speaks; every turn goes through the
// bidbyvoice tool to our own engine, and the model says our reply word for word. A session ends by itself at
// the minute limit, and any failure ends it so the normal voice takes over.
import type { Language } from "@/domain/types";
import type { ProviderId } from "./catalog";
import { classifyHttp, type VoiceErrorKind } from "./errors";
import { openMic } from "./recorder";

export type LiveState = "listening" | "understanding" | "speaking";

export type LiveEnd = VoiceErrorKind | "limit" | "stopped";

export type LiveCallbacks = {
	/** One user turn: our engine's reply text, to be spoken word for word. */
	onTurn: (utterance: string) => Promise<string>;
	/** The words heard so far. */
	onHeard: (text: string) => void;
	onState: (state: LiveState) => void;
	/** The session ended; `turns` is how many turns it completed, `seconds` how long it ran. */
	onEnd: (why: LiveEnd, turns: number, seconds: number) => void;
};

type Event = {
	type?: string;
	call_id?: string;
	name?: string;
	arguments?: string;
	delta?: string;
	transcript?: string;
	response?: {
		output?: Array<{
			type?: string;
			call_id?: string;
			name?: string;
			arguments?: string;
		}>;
	};
};

/** One Live session, whichever provider runs it. */
export interface LiveTransport {
	start(
		id: ProviderId,
		languages: Language[],
		maxMinutes: number,
	): Promise<void>;
	stop(): void;
}

/** OpenAI Realtime over WebRTC. */
export class LiveSession implements LiveTransport {
	private pc: RTCPeerConnection | null = null;
	private dc: RTCDataChannel | null = null;
	private stream: MediaStream | null = null;
	private audio: HTMLAudioElement | null = null;
	private timer: number | null = null;
	private started = 0;
	private turns = 0;
	private ended = false;
	private handled = new Set<string>();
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
		const { secret, callUrl } = (await res.json()) as {
			secret: string;
			callUrl: string;
		};
		try {
			this.stream = await openMic();
		} catch {
			return this.end("other");
		}
		if (this.ended) return this.cleanup();

		const pc = new RTCPeerConnection();
		this.pc = pc;
		const audio = new Audio();
		audio.autoplay = true;
		this.audio = audio;
		pc.ontrack = (e) => {
			audio.srcObject = e.streams[0];
		};
		for (const track of this.stream.getAudioTracks())
			pc.addTrack(track, this.stream);
		const dc = pc.createDataChannel("oai-events");
		this.dc = dc;
		dc.onmessage = (e) => void this.onEvent(e.data);
		pc.onconnectionstatechange = () => {
			if (
				pc.connectionState === "failed" ||
				pc.connectionState === "disconnected"
			)
				this.end("unreachable");
		};

		try {
			const offer = await pc.createOffer();
			await pc.setLocalDescription(offer);
			const answer = await fetch(callUrl, {
				method: "POST",
				body: offer.sdp,
				headers: {
					Authorization: `Bearer ${secret}`,
					"Content-Type": "application/sdp",
				},
			});
			if (!answer.ok)
				return this.end(
					classifyHttp(answer.status, await answer.text().catch(() => "")),
				);
			await pc.setRemoteDescription({
				type: "answer",
				sdp: await answer.text(),
			});
		} catch {
			return this.end("unreachable");
		}
		this.cb.onState("listening");
		// Cost guard: a session never runs past the chosen number of minutes.
		this.timer = window.setTimeout(
			() => this.end("limit"),
			maxMinutes * 60_000,
		);
	}

	private send(event: unknown) {
		if (this.dc?.readyState === "open") this.dc.send(JSON.stringify(event));
	}

	private async onEvent(raw: unknown) {
		let e: Event;
		try {
			e = JSON.parse(String(raw)) as Event;
		} catch {
			return;
		}
		switch (e.type) {
			case "input_audio_buffer.speech_started":
				this.heard = "";
				this.cb.onState("listening");
				return;
			case "conversation.item.input_audio_transcription.delta":
				this.heard += e.delta ?? "";
				this.cb.onHeard(this.heard);
				return;
			case "conversation.item.input_audio_transcription.completed":
				this.heard = e.transcript ?? this.heard;
				this.cb.onHeard(this.heard);
				return;
			case "output_audio_buffer.started":
				this.cb.onState("speaking");
				return;
			case "output_audio_buffer.stopped":
				this.cb.onState("listening");
				return;
			case "response.function_call_arguments.done":
				return this.tool(e.call_id, e.name, e.arguments);
			case "response.done":
				for (const item of e.response?.output ?? [])
					if (item.type === "function_call")
						await this.tool(item.call_id, item.name, item.arguments);
				return;
		}
	}

	/** The model's only way to act: hand the user's words to our engine and say our reply. */
	private async tool(callId?: string, name?: string, args?: string) {
		if (!callId || name !== "bidbyvoice" || this.handled.has(callId)) return;
		this.handled.add(callId);
		let utterance = "";
		try {
			utterance = String(
				(JSON.parse(args ?? "{}") as { utterance?: unknown }).utterance ?? "",
			);
		} catch {
			utterance = "";
		}
		this.cb.onState("understanding");
		const say = utterance.trim() ? await this.cb.onTurn(utterance.trim()) : "";
		if (this.ended) return;
		this.turns++;
		this.send({
			type: "conversation.item.create",
			item: {
				type: "function_call_output",
				call_id: callId,
				output: JSON.stringify({ say }),
			},
		});
		this.send({ type: "response.create" });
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
		this.dc?.close();
		this.pc?.close();
		for (const t of this.stream?.getTracks() ?? []) t.stop();
		if (this.audio) this.audio.srcObject = null;
		this.pc = null;
		this.dc = null;
		this.stream = null;
	}
}
