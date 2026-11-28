"use client";
// Until any voice key is set, say so at the top of Talk and Voice settings: the free browser voice is in use,
// and a key of your own gives more accurate listening and natural Indian-language voices. It goes away as soon
// as a key is set (typed in Settings or on the server), and it waits for the key status so it never flashes.
import Link from "next/link";
import { useEffect } from "react";
import { loadVoiceSettings, useVoiceSettings } from "@/speech/settings";
import { IconSpeaker } from "../icons";

export function NoKeyBanner({ showLink = true }: { showLink?: boolean }) {
	const s = useVoiceSettings();
	useEffect(() => {
		void loadVoiceSettings();
	}, []);
	const anyKey = Object.values(s.keys).some((k) => k?.set);
	if (!s.loaded || anyKey) return null;
	return (
		<div
			role="status"
			className="flex items-start gap-3 rounded-2xl bg-danger-soft px-4 py-3 ring-1 ring-danger/25"
		>
			<span
				aria-hidden
				className="mt-1.5 size-2 shrink-0 rounded-full bg-danger"
			/>
			<div className="min-w-0 flex-1 text-[13px] leading-snug">
				<p className="font-semibold text-danger">No voice key added yet</p>
				<p className="mt-0.5 text-ink/80">
					You're on the free browser voice. For sharper listening and natural
					Hindi, Telugu and Kannada voices, add an API key of your own.
				</p>
			</div>
			{showLink && (
				<Link
					href="/voice"
					className="inline-flex shrink-0 items-center gap-1.5 self-center rounded-full bg-danger px-3 py-1.5 text-[13px] font-medium text-white hover:brightness-110"
				>
					<IconSpeaker className="size-4" />
					Add a key
				</Link>
			)}
		</div>
	);
}
