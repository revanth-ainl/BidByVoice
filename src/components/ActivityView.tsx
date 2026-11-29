"use client";
// The Activity log (F10): every change, grouped by day, with what was heard and how it was given;
// searchable, and filtered by how the change was given (spoken, tapped, typed).
import { motion } from "motion/react";
import { type ComponentType, type SVGProps, useMemo, useState } from "react";
import { sampleText } from "@/conversation/engine";
import { timeOnly } from "@/domain/format";
import {
	type Activity,
	type ActivitySource,
	LANGUAGE_LABEL,
} from "@/domain/types";
import { lastUndoable, useDemoSelect } from "@/state/store";
import {
	IconHand,
	IconKeyboard,
	IconMic,
	IconReset,
	IconSearch,
} from "./icons";
import { Button, cx } from "./ui";
import { askHere, listenHere } from "./voice/VoiceLayer";

const SOURCE: Record<
	ActivitySource,
	{ label: string; icon: ComponentType<SVGProps<SVGSVGElement>> }
> = {
	voice: { label: "Spoken", icon: IconMic },
	live: { label: "Spoken (Live)", icon: IconMic },
	tapped: { label: "Tapped", icon: IconHand },
	typed: { label: "Typed", icon: IconKeyboard },
	screen: { label: "On screen", icon: IconReset },
};

const DAY = new Intl.DateTimeFormat("en-IN", {
	weekday: "long",
	day: "numeric",
	month: "long",
	timeZone: "Asia/Kolkata",
});

function dayLabel(iso: string): string {
	const key = (d: Date) =>
		d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
	const d = new Date(iso);
	const today = new Date();
	const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
	if (key(d) === key(today)) return "Today";
	if (key(d) === key(yesterday)) return "Yesterday";
	return DAY.format(d);
}

function groupByDay(
	items: Activity[],
): Array<{ day: string; items: Activity[] }> {
	const groups: Array<{ day: string; items: Activity[] }> = [];
	for (const a of items) {
		const day = dayLabel(a.at);
		const last = groups[groups.length - 1];
		if (last && last.day === day) last.items.push(a);
		else groups.push({ day, items: [a] });
	}
	return groups;
}

type Show = "all" | ActivitySource;

export function ActivityView() {
	const activity = useDemoSelect((s) => s.activity);
	// The latest change that can still be undone gets an Undo, which asks for a yes like a spoken undo.
	const undoable = useDemoSelect((s) => lastUndoable(s)?.id ?? null);
	const language = useDemoSelect((s) => s.language) ?? "hi";
	const [query, setQuery] = useState("");
	const [show, setShow] = useState<Show>("all");

	const shown = useMemo(() => {
		const q = query.trim().toLowerCase();
		return (activity ?? []).filter(
			(a) =>
				(show === "all" || a.source === show) &&
				(!q ||
					[a.action, a.heard ?? "", LANGUAGE_LABEL[a.language]]
						.join(" ")
						.toLowerCase()
						.includes(q)),
		);
	}, [activity, query, show]);

	// All, then each way a change can be given; "On screen" only once something was done that way.
	const options: Array<{ key: Show; label: string; count: number }> = [
		{ key: "all", label: "All", count: activity?.length ?? 0 },
		...(Object.keys(SOURCE) as ActivitySource[])
			.map((k) => ({
				key: k as Show,
				label: SOURCE[k].label,
				count: (activity ?? []).filter((a) => a.source === k).length,
			}))
			.filter((o) => (o.key !== "screen" && o.key !== "live") || o.count > 0),
	];

	return (
		<div className="mx-auto max-w-3xl">
			<p className="text-[15px] text-muted">
				Every change, with what was heard. Say “wapas karo” to undo the last
				one.
			</p>

			{activity && activity.length > 0 && (
				<div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
					<fieldset className="flex gap-0.5 overflow-x-auto rounded-[10px] bg-fill p-0.5 [scrollbar-width:none]">
						<legend className="sr-only">How the change was given</legend>
						{options.map((o) => (
							<button
								key={o.key}
								type="button"
								onClick={() => setShow(o.key)}
								aria-pressed={show === o.key}
								className={cx(
									"flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium",
									show === o.key
										? "bg-card text-ink shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
										: "text-muted hover:text-ink",
								)}
							>
								{o.label}
								<span className="tabular-nums text-muted">{o.count}</span>
							</button>
						))}
					</fieldset>
					<label className="relative sm:ml-auto sm:w-64">
						<span className="sr-only">Search the activity log</span>
						<IconSearch className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
						<input
							type="search"
							value={query}
							onChange={(e) => setQuery(e.target.value)}
							placeholder="Search"
							className="h-9 w-full rounded-[10px] bg-fill pl-9 pr-3 text-[15px] placeholder:text-muted"
						/>
					</label>
				</div>
			)}

			{activity === null ? (
				<div className="mt-6 h-40 animate-pulse rounded-2xl bg-fill" />
			) : activity.length === 0 ? (
				<div className="mt-10 flex flex-col items-center py-10 text-center">
					<span className="grid size-12 place-items-center rounded-full bg-fill text-muted">
						<IconReset className="size-5" />
					</span>
					<p className="mt-4 text-[17px] font-semibold">No changes yet</p>
					<p className="mt-1 max-w-xs text-[15px] text-muted">
						Keep a tender or set one aside by voice, and it appears here.
					</p>
					<Button
						variant="primary"
						size="md"
						className="mt-6"
						onClick={listenHere}
					>
						<IconMic className="size-4" />
						Start talking
					</Button>
				</div>
			) : shown.length === 0 ? (
				<div className="mt-10 py-10 text-center">
					<p className="text-[17px] font-semibold">No change matches</p>
					<p className="mt-1 text-[15px] text-muted">
						Try other words, or show all changes.
					</p>
					<button
						type="button"
						onClick={() => {
							setQuery("");
							setShow("all");
						}}
						className="mt-4 text-[15px] font-medium text-voice hover:underline"
					>
						Show all changes
					</button>
				</div>
			) : (
				<div className="mt-6 space-y-6">
					{groupByDay(shown).map((g) => (
						<section key={g.day}>
							<h2 className="px-1 text-[13px] font-medium text-muted">
								{g.day}
							</h2>
							<ol className="mt-1.5 divide-y divide-border overflow-hidden rounded-2xl bg-card ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
								{g.items.map((a) => {
									const source = SOURCE[a.source] ?? SOURCE.screen;
									return (
										<motion.li
											key={a.id}
											layout="position"
											initial={{ opacity: 0 }}
											animate={{ opacity: 1 }}
											className="flex gap-3 px-4 py-3"
										>
											<span
												className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-fill text-muted"
												title={source.label}
											>
												<source.icon className="size-3.5" />
											</span>
											<div className="min-w-0 flex-1">
												<p className="text-[15px] leading-snug">{a.action}</p>
												<p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-muted">
													<span>{source.label}</span>
													{a.heard && (
														<>
															<span aria-hidden>·</span>
															<q lang={a.language}>{a.heard}</q>
														</>
													)}
													<span aria-hidden>·</span>
													<span>{LANGUAGE_LABEL[a.language]}</span>
												</p>
											</div>
											<div className="flex shrink-0 flex-col items-end gap-1">
												<time
													dateTime={a.at}
													className="text-[13px] tabular-nums text-muted"
												>
													{timeOnly(a.at)}
												</time>
												{a.id === undoable && (
													<button
														type="button"
														onClick={() =>
															askHere(sampleText("undo", language))
														}
														className="rounded-full px-2 py-0.5 text-[13px] font-medium text-voice hover:bg-voice-soft"
													>
														Undo
													</button>
												)}
											</div>
										</motion.li>
									);
								})}
							</ol>
						</section>
					))}
				</div>
			)}
		</div>
	);
}
