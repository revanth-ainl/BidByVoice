"use client";
// Live words from a streaming listening provider (BBV-68). The server hands out a short-lived token; the
// browser streams 16 kHz PCM straight to the provider and shows the words as they come. Audio recorded before
// the socket opens is buffered, so the first words are not lost. If anything fails, finish() says so (null)
// and the caller sends the whole recording to the batch path instead.
import type { Language } from "@/domain/types";
import type { ProviderId } from "./catalog";
import { pcm16 } from "./recorder";

type Results = {
	type?: string;
	is_final?: boolean;
	channel?: { alternatives?: Array<{ transcript?: string }> };
};

export class LiveStream {
	private ws: WebSocket | null = null;
	private queue: ArrayBuffer[] = [];
	private finals: string[] = [];
	private interim = "";
	private broken = false;
	private onClosed: (() => void) | null = null;

	constructor(
		id: ProviderId,
		language: Language,
		private onWords: (text: string) => void,
	) {
		void this.open(id, language);
	}

	private async open(id: ProviderId, language: Language) {
		const res = await fetch("/api/speech/stream", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ provider: id, language }),
		}).catch(() => null);
		if (!res?.ok) {
			this.broken = true;
			return;
		}
		const { url, protocols } = (await res.json()) as {
			url: string;
			protocols: string[];
		};
		try {
			const ws = new WebSocket(url, protocols);
			ws.binaryType = "arraybuffer";
			this.ws = ws;
			ws.onopen = () => {
				for (const b of this.queue) ws.send(b);
				this.queue = [];
			};
			ws.onerror = () => {
				this.broken = true;
			};
			ws.onclose = () => this.onClosed?.();
			ws.onmessage = (e) => {
				let d: Results;
				try {
					d = JSON.parse(String(e.data)) as Results;
				} catch {
					return;
				}
				if (d.type !== "Results") return;
				const t = d.channel?.alternatives?.[0]?.transcript?.trim() ?? "";
				if (d.is_final) {
					if (t) this.finals.push(t);
					this.interim = "";
				} else this.interim = t;
				const words = [...this.finals, this.interim].join(" ").trim();
				if (words) this.onWords(words);
			};
		} catch {
			this.broken = true;
		}
	}

	send(frame: Float32Array, sampleRate: number) {
		if (this.broken) return;
		const buf = pcm16(frame, sampleRate).buffer as ArrayBuffer;
		if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(buf);
		else if (this.queue.length < 400) this.queue.push(buf);
	}

	/** The words heard, once the provider has finished; null if the stream failed. */
	finish(): Promise<string | null> {
		const ws = this.ws;
		if (this.broken || !ws || ws.readyState !== WebSocket.OPEN)
			return Promise.resolve(null);
		ws.send(JSON.stringify({ type: "CloseStream" }));
		return new Promise((resolve) => {
			const done = () => resolve(this.broken ? null : this.finals.join(" "));
			const t = window.setTimeout(() => {
				ws.close();
				done();
			}, 2000);
			this.onClosed = () => {
				window.clearTimeout(t);
				done();
			};
		});
	}

	close() {
		if (this.ws && this.ws.readyState <= WebSocket.OPEN) this.ws.close();
	}
}
