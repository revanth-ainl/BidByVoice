"use client";
// A tender's details in a side panel: facts, every check with its result, flags, corrigenda, documents.
// Changes are made by voice; the panel says what to say.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef } from "react";
import { setFocus } from "@/conversation/engine";
import { dateTime, inr } from "@/domain/format";
import { reasons } from "@/domain/scoring";
import {
	type CheckResult,
	NFU_REASONS,
	PORTAL_NAME,
	type ScoredTender,
} from "@/domain/types";
import { markSeen } from "@/state/store";
import { IconCheck, IconFile, IconMic, IconQuestion, IconX } from "../icons";
import { Badge, ButtonLink, cx } from "../ui";
import { BandChip, ClosesCell, Flags, MatchBar } from "./parts";

const RESULT_ICON: Record<CheckResult, typeof IconCheck> = {
	pass: IconCheck,
	fail: IconX,
	unknown: IconQuestion,
};
const RESULT_STYLE: Record<CheckResult, string> = {
	pass: "bg-success-soft text-success",
	fail: "bg-danger-soft text-danger",
	unknown: "bg-neutral-soft text-muted",
};
const RESULT_WORD: Record<CheckResult, string> = {
	pass: "Passed",
	fail: "Did not match",
	unknown: "Not known",
};
const CHECK_LABEL: Record<string, string> = {
	category: "What you do",
	excluded: "What you don't do",
	value: "Value",
	emd: "EMD",
	location: "Location",
	time: "Time left",
};

function Fact({
	label,
	children,
}: {
	label: string;
	children: React.ReactNode;
}) {
	return (
		<div className="rounded-xl bg-surface p-3">
			<dt className="text-xs text-muted">{label}</dt>
			<dd className="mt-0.5 font-medium">{children}</dd>
		</div>
	);
}

export function TenderDrawer({
	tender,
	onClose,
}: {
	tender: ScoredTender | null;
	onClose: () => void;
}) {
	const closeRef = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		if (!tender) return;
		markSeen([tender.id]);
		setFocus(tender.id);
		closeRef.current?.focus();
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [tender, onClose]);

	return (
		<AnimatePresence>
			{tender && (
				<>
					<motion.div
						key="scrim"
						className="fixed inset-0 z-40 bg-black/40"
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						onClick={onClose}
						aria-hidden
					/>
					<motion.aside
						key="panel"
						role="dialog"
						aria-modal="true"
						aria-labelledby="tender-title"
						className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col border-l border-border bg-card shadow-2xl"
						initial={{ x: "100%" }}
						animate={{ x: 0 }}
						exit={{ x: "100%" }}
						transition={{ type: "spring", stiffness: 420, damping: 40 }}
					>
						<div className="flex items-start gap-3 border-b border-border p-5">
							<div className="min-w-0 flex-1">
								<p className="text-xs text-muted">
									{tender.buyer_short} · {tender.portal} ·{" "}
									{tender.portal_tender_id}
								</p>
								<h2 id="tender-title" className="mt-1 text-lg font-semibold">
									{tender.title}
								</h2>
								<div className="mt-2 flex flex-wrap items-center gap-2">
									<MatchBar score={tender.score} band={tender.band} />
									<BandChip band={tender.band} />
									{tender.status === "kept" && (
										<Badge tone="violet">In our tenders</Badge>
									)}
									{tender.status === "not_for_us" && (
										<Badge tone="neutral">Not for us</Badge>
									)}
								</div>
							</div>
							<button
								ref={closeRef}
								type="button"
								onClick={onClose}
								className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface hover:text-ink"
								aria-label="Close"
							>
								<IconX className="size-5" />
							</button>
						</div>

						<div className="flex-1 space-y-6 overflow-y-auto p-5">
							<p className="text-sm leading-relaxed text-muted">
								{tender.summary}
							</p>

							<dl className="grid grid-cols-2 gap-2 text-sm">
								<Fact label="Buyer">{tender.authority}</Fact>
								<Fact label="Portal">{PORTAL_NAME[tender.portal]}</Fact>
								<Fact label="Value">{inr(tender.value)}</Fact>
								<Fact label="EMD">{inr(tender.emd)}</Fact>
								<Fact label="Last date">
									<ClosesCell t={tender} />
								</Fact>
								<Fact label="Location">
									{tender.location}, {tender.state}
								</Fact>
								<Fact label="Reference">{tender.reference}</Fact>
								<Fact label="Category">{tender.category}</Fact>
							</dl>

							{tender.status === "not_for_us" && tender.nfu_reason_code && (
								<p className="rounded-xl bg-surface p-3 text-sm">
									Set aside: {NFU_REASONS[tender.nfu_reason_code]}
									{tender.nfu_comment ? ` (“${tender.nfu_comment}”)` : ""}
								</p>
							)}

							<section>
								<h3 className="text-sm font-semibold">Why this match %</h3>
								<ul className="mt-2 space-y-1.5">
									{(() => {
										const r = reasons(tender);
										return [...r.passed, ...r.failed, ...r.unknown];
									})().map((c) => {
										const Icon = RESULT_ICON[c.result];
										return (
											<li
												key={c.name}
												className="flex items-start gap-2.5 rounded-xl border border-border p-2.5 text-sm"
											>
												<span
													className={cx(
														"mt-0.5 grid size-5 shrink-0 place-items-center rounded-full",
														RESULT_STYLE[c.result],
													)}
												>
													<Icon className="size-3.5" />
													<span className="sr-only">
														{RESULT_WORD[c.result]}
													</span>
												</span>
												<span className="flex-1">
													<span className="font-medium">
														{CHECK_LABEL[c.name] ?? c.name}
													</span>
													<span className="text-muted"> · {c.detail}</span>
												</span>
												<span className="text-xs tabular-nums text-muted">
													+{c.points}
												</span>
											</li>
										);
									})}
								</ul>
							</section>

							{tender.flags.length > 0 && (
								<section>
									<h3 className="text-sm font-semibold">Flags</h3>
									<div className="mt-2">
										<Flags flags={tender.flags} />
									</div>
								</section>
							)}

							{tender.corrigenda.length > 0 && (
								<section>
									<h3 className="text-sm font-semibold">Corrigenda</h3>
									<ul className="mt-2 space-y-1.5 text-sm">
										{tender.corrigenda.map((c) => (
											<li key={c.number} className="rounded-xl bg-surface p-3">
												<span className="font-medium">
													Corrigendum {c.number}
												</span>{" "}
												<span className="text-muted">· {dateTime(c.date)}</span>
												<p className="mt-1 text-muted">{c.summary}</p>
											</li>
										))}
									</ul>
								</section>
							)}

							{tender.documents.length > 0 && (
								<section>
									<h3 className="text-sm font-semibold">Documents</h3>
									<ul className="mt-2 flex flex-wrap gap-2 text-sm">
										{tender.documents.map((d) => (
											<li
												key={d}
												className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1"
											>
												<IconFile className="size-4 text-muted" />
												{d}
											</li>
										))}
									</ul>
								</section>
							)}
						</div>

						<div className="border-t border-border bg-surface p-4">
							<p className="text-xs text-muted">
								Changes are made by voice. Say “Isko rakh lo” to keep it, or
								“Yeh hamare liye nahi” with a reason.
							</p>
							<ButtonLink
								href="/talk"
								variant="voice"
								size="md"
								className="mt-3 w-full"
							>
								<IconMic className="size-4" />
								Ask about it by voice
							</ButtonLink>
						</div>
					</motion.aside>
				</>
			)}
		</AnimatePresence>
	);
}
