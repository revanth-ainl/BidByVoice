"use client";
// The Activity log (F10): every change, grouped by day, with what was heard and how it was given.
import { motion } from "motion/react";
import type { ComponentType, SVGProps } from "react";
import { timeOnly } from "@/domain/format";
import {
	type Activity,
	type ActivitySource,
	LANGUAGE_LABEL,
} from "@/domain/types";
import { useDemoSelect } from "@/state/store";
import { IconHand, IconKeyboard, IconMic, IconReset } from "./icons";
import { ButtonLink } from "./ui";

const SOURCE: Record<
	ActivitySource,
	{ label: string; icon: ComponentType<SVGProps<SVGSVGElement>> }
> = {
	voice: { label: "Spoken", icon: IconMic },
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

export function ActivityView() {
	const activity = useDemoSelect((s) => s.activity);

	return (
		<div className="mx-auto max-w-3xl">
			<h1 className="text-[28px] font-semibold">Activity log</h1>
			<p className="mt-1 text-[15px] text-muted">
				Every change, with what was heard. Say “wapas karo” to undo the last
				one.
			</p>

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
					<ButtonLink href="/talk" variant="primary" size="md" className="mt-6">
						<IconMic className="size-4" />
						Start talking
					</ButtonLink>
				</div>
			) : (
				<div className="mt-6 space-y-6">
					{groupByDay(activity).map((g) => (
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
											<time
												dateTime={a.at}
												className="shrink-0 text-[13px] tabular-nums text-muted"
											>
												{timeOnly(a.at)}
											</time>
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
