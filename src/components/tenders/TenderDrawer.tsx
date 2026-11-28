"use client";
// A tender's details in a side panel: facts, every check with its result, flags, corrigenda, documents.
// Changes are made by voice; the panel says what to say.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef } from "react";
import { setFocus } from "@/conversation/engine";
import { eligibility, type PqKey } from "@/domain/eligibility";
import { dateTime, inr, inrShort } from "@/domain/format";
import { SAMPLE_CREDENTIALS } from "@/domain/sample";
import { reasons } from "@/domain/scoring";
import {
	BID_STATUS_LABEL,
	type CheckResult,
	NFU_REASONS,
	PORTAL_NAME,
	type ScoredTender,
} from "@/domain/types";
import { markSeen } from "@/state/store";
import { IconCheck, IconFile, IconMic, IconQuestion, IconX } from "../icons";
import { Badge, ButtonLink, cx } from "../ui";
import {
	BandChip,
	BidChip,
	ClosesCell,
	Flags,
	MatchBar,
	placeLine,
	sourceLine,
} from "./parts";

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

const PQ_LABEL: Record<PqKey, string> = {
	turnover: "Average turnover",
	experience: "Similar work experience",
	oem: "OEM authorisation letter",
	iso: "ISO 9001",
	office: "Service centre in the state",
	emd: "EMD",
};

const PQ_FIX: Partial<Record<PqKey, string>> = {
	turnover: "Add a consortium partner's turnover.",
	experience:
		"Ask in a pre-bid query to accept two works of 50%, or bid as a JV with a partner who has the certificate.",
	oem: "Ask the OEM for an authorisation letter for this tender.",
	iso: "Renew the certificate.",
	office:
		"Give an undertaking to open a service centre within 30 days of award.",
};

function pqDetail(key: PqKey, d: Record<string, unknown>): string {
	const r = (n: unknown) => inrShort(Number(n ?? 0));
	switch (key) {
		case "turnover":
			return `Need ${r(d.need)}, you have ${r(d.have)}`;
		case "experience":
			return `One work of ${r(d.need_one)} or two of ${r(d.need_two)}; your largest is ${d.best ? r(d.best) : "none"}`;
		case "oem":
			return `For ${d.subject}`;
		case "office":
			return `Needed in ${d.state}`;
		case "emd":
			return d.mse
				? "Exempt as a micro or small enterprise"
				: `${r(d.emd)} to be paid`;
		default:
			return "";
	}
}

function BidSection({ t }: { t: ScoredTender }) {
	const b = t.bid;
	if (!b) return null;
	const rows: Array<[string, string]> = [
		["Bid", b.bid_id],
		["Status", BID_STATUS_LABEL[b.bid_status]],
	];
	if (b.decision)
		rows.push([
			"Decision",
			`${b.decision === "go" ? "Go" : "No-Go"}${b.decision_reason ? `: “${b.decision_reason}”` : ""}`,
		]);
	if (b.submitted_at) rows.push(["Submitted", dateTime(b.submitted_at)]);
	if (b.result === "won" && b.awarded_value)
		rows.push(["Won at", inr(b.awarded_value)]);
	if (b.result === "lost" && b.our_rank)
		rows.push(["Our rank", `L${b.our_rank}`]);
	if (b.agent_job)
		rows.push([
			"Bid Manager",
			`Working since ${dateTime(b.agent_job.started_at)}${b.agent_job.mode === "sample" ? " (sample job)" : ""}`,
		]);
	rows.push([
		"EMD",
		b.emd_paid
			? b.emd_returned
				? "Paid, returned"
				: "Paid, not back yet"
			: "Not paid",
	]);
	return (
		<section>
			<h3 className="text-sm font-semibold">Our bid</h3>
			<dl className="mt-2 divide-y divide-border rounded-xl border border-border text-sm">
				{rows.map(([k, v]) => (
					<div key={k} className="flex justify-between gap-4 px-3 py-2">
						<dt className="text-muted">{k}</dt>
						<dd className="text-right font-medium">{v}</dd>
					</div>
				))}
			</dl>
		</section>
	);
}

function EligibilitySection({ t }: { t: ScoredTender }) {
	const e = eligibility(t, SAMPLE_CREDENTIALS);
	return (
		<section>
			<h3 className="flex items-center gap-2 text-sm font-semibold">
				Eligibility
				<Badge tone={e.eligible ? "green" : "amber"}>
					{e.eligible
						? "Eligible"
						: `${e.gaps.length} gap${e.gaps.length === 1 ? "" : "s"}`}
				</Badge>
			</h3>
			<ul className="mt-2 space-y-1.5">
				{e.items.map((i) => (
					<li
						key={i.key}
						className="flex items-start gap-2.5 rounded-xl border border-border p-2.5 text-sm"
					>
						<span
							className={cx(
								"mt-0.5 grid size-5 shrink-0 place-items-center rounded-full",
								i.met
									? "bg-success-soft text-success"
									: "bg-danger-soft text-danger",
							)}
						>
							{i.met ? (
								<IconCheck className="size-3.5" />
							) : (
								<IconX className="size-3.5" />
							)}
							<span className="sr-only">{i.met ? "Met" : "Gap"}</span>
						</span>
						<span className="flex-1">
							<span className="font-medium">{PQ_LABEL[i.key]}</span>
							<span className="text-muted"> · {pqDetail(i.key, i.data)}</span>
							{!i.met && PQ_FIX[i.key] && (
								<span className="mt-1 block text-xs text-ink">
									To close it: {PQ_FIX[i.key]}
								</span>
							)}
						</span>
					</li>
				))}
			</ul>
		</section>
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
								<p className="text-xs text-muted">{sourceLine(tender)}</p>
								<h2 id="tender-title" className="mt-1 text-lg font-semibold">
									{tender.title}
								</h2>
								<div className="mt-2 flex flex-wrap items-center gap-2">
									<MatchBar score={tender.score} band={tender.band} />
									<BandChip band={tender.band} />
									<BidChip t={tender} />
									{tender.status === "kept" && !tender.bid && (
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
								<Fact label="Location">{placeLine(tender)}</Fact>
								<Fact label="Reference">{tender.reference}</Fact>
								<Fact label="Category">{tender.category}</Fact>
							</dl>

							{tender.status === "not_for_us" && tender.nfu_reason_code && (
								<p className="rounded-xl bg-surface p-3 text-sm">
									Set aside: {NFU_REASONS[tender.nfu_reason_code]}
									{tender.nfu_comment ? ` (“${tender.nfu_comment}”)` : ""}
								</p>
							)}

							<BidSection t={tender} />
							<EligibilitySection t={tender} />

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
								Changes are made by voice. Say “Isko rakh lo”, “Kya hum eligible
								hain?” or “Is mein Go karo” with a reason.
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
