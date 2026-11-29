"use client";
// Until any voice key is set, a red strip under the top bar of every screen says so: the free browser voice
// is in use, and a key of your own gives sharper listening and natural Indian-language voices. It stays in
// view while you scroll, goes away as soon as a key is set (typed in Settings or on the server), and waits
// for the key status so it never flashes.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { loadVoiceSettings, useVoiceSettings } from "@/speech/settings";
import { IconSpeaker } from "../icons";

export function NoKeyBanner() {
	const s = useVoiceSettings();
	const path = usePathname();
	useEffect(() => {
		void loadVoiceSettings();
	}, []);
	const anyKey = Object.values(s.keys).some((k) => k?.set);
	if (!s.loaded || anyKey) return null;
	const onVoice = path === "/voice" || path.startsWith("/voice/");
	return (
		<div
			role="status"
			className="flex items-center gap-3 border-b border-danger/25 bg-danger-soft px-4 py-2 md:px-6"
		>
			<span aria-hidden className="size-2 shrink-0 rounded-full bg-danger" />
			<p className="min-w-0 flex-1 text-[13px] leading-snug">
				<span className="font-semibold text-danger">
					No voice key added yet
				</span>
				<span className="hidden text-ink/80 sm:inline">
					{" "}
					· Using the free browser voice.
				</span>
				<span className="hidden text-ink/80 lg:inline">
					{" "}
					Add a key for sharper listening and natural Hindi and Telugu voices.
				</span>
			</p>
			{onVoice ? (
				<span className="hidden shrink-0 text-[13px] font-medium text-danger sm:inline">
					Add one below
				</span>
			) : (
				<Link
					href="/voice"
					className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-danger px-3 py-1 text-[13px] font-medium text-white hover:brightness-110"
				>
					<IconSpeaker className="size-4" />
					Add a key
				</Link>
			)}
		</div>
	);
}
