"use client";
// The Activity log (F10): every change with its time, what was heard, how it was given, and what was done.
import { AnimatePresence, motion } from "motion/react";
import { dateTime } from "@/domain/format";
import { LANGUAGE_LABEL } from "@/domain/types";
import { useDemoSelect } from "@/state/store";
import { IconMic } from "./icons";
import { Badge, ButtonLink, Card } from "./ui";

const SOURCE: Record<
	string,
	{ label: string; tone: "violet" | "blue" | "neutral" }
> = {
	voice: { label: "Spoken", tone: "violet" },
	tapped: { label: "Tapped", tone: "blue" },
	typed: { label: "Typed", tone: "neutral" },
	screen: { label: "On screen", tone: "neutral" },
};

export function ActivityView() {
	const activity = useDemoSelect((s) => s.activity);
	const tenders = useDemoSelect((s) => s.tenders);

	return (
		<div>
			<div className="flex flex-wrap items-end justify-between gap-4">
				<div>
					<h1 className="text-2xl font-semibold tracking-tight">
						Activity log
					</h1>
					<p className="mt-1 text-sm text-muted">
						Every change, with what was heard and what was done. Say “wapas
						karo” to undo the last one.
					</p>
				</div>
			</div>

			{activity === null ? (
				<div className="mt-6 h-40 animate-pulse rounded-2xl border border-border bg-card" />
			) : activity.length === 0 ? (
				<Card className="mt-6 p-10 text-center">
					<p className="font-medium">No changes yet</p>
					<p className="mt-1 text-sm text-muted">
						Keep a tender or set one aside by voice, and it appears here.
					</p>
					<ButtonLink href="/talk" variant="voice" size="md" className="mt-5">
						<IconMic className="size-4" />
						Start talking
					</ButtonLink>
				</Card>
			) : (
				<ol className="mt-6 space-y-2">
					<AnimatePresence initial={false}>
						{activity.map((a) => {
							const tender = a.tender_id
								? tenders?.find((t) => t.id === a.tender_id)
								: null;
							const source = SOURCE[a.source] ?? SOURCE.screen;
							return (
								<motion.li
									key={a.id}
									layout
									initial={{ opacity: 0, y: -6 }}
									animate={{ opacity: 1, y: 0 }}
									className="grid gap-2 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[8.5rem_minmax(0,1fr)]"
								>
									<time
										dateTime={a.at}
										className="text-sm tabular-nums text-muted"
									>
										{dateTime(a.at)}
									</time>
									<div className="min-w-0">
										<p className="font-medium">{a.action}</p>
										{tender && (
											<p className="mt-0.5 truncate text-sm text-muted">
												{tender.title} · {tender.buyer_short}
											</p>
										)}
										<p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
											<Badge tone={source.tone}>{source.label}</Badge>
											<span className="text-xs text-muted">
												{LANGUAGE_LABEL[a.language]}
											</span>
											{a.heard && (
												<q className="text-muted" lang={a.language}>
													{a.heard}
												</q>
											)}
										</p>
									</div>
								</motion.li>
							);
						})}
					</AnimatePresence>
				</ol>
			)}
		</div>
	);
}
