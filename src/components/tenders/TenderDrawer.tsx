"use client";
// A tender's details in a side sheet, laid out like a settings page: grouped rows of facts, eligibility
// as a checklist (gaps first), why it matched, and our bid. Changes are made by voice.
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useEffect, useRef } from "react";
import { sampleText, setFocus } from "@/conversation/engine";
import { eligibility, type PqKey } from "@/domain/eligibility";
import {
	dateTime,
	daysLeftText,
	inr,
	inrShort,
	isUrgent,
	shortDate,
} from "@/domain/format";
import { SAMPLE_CREDENTIALS } from "@/domain/sample";
import { reasons } from "@/domain/scoring";
import {
	BAND_LABEL,
	type CheckResult,
	NFU_REASONS,
	PORTAL_NAME,
	type ScoredTender,
} from "@/domain/types";
import { markSeen, useDemoSelect } from "@/state/store";
import { IconCheck, IconMic, IconQuestion, IconX } from "../icons";
import { Button, cx } from "../ui";
import { askHere, listenHere } from "../voice/VoiceLayer";
import {
	FlagText,
	MatchScore,
	placeLine,
	StatusLabel,
	sourceLine,
} from "./parts";

const CHECK_LABEL: Record<string, string> = {
	category: "What you do",
	excluded: "What you don't do",
	value: "Value",
	emd: "EMD",
	location: "Location",
	time: "Time left",
};

const PQ_LABEL: Record<PqKey, string> = {
	turnover: "Average turnover",
	experience: "Similar work",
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

/** A titled group of rows, like a section in Settings. */
function Group({
	title,
	aside,
	children,
}: {
	title: string;
	aside?: ReactNode;
	children: ReactNode;
}) {
	return (
		<section>
			<h3 className="flex items-center justify-between px-1 text-[13px] font-medium text-muted">
				{title}
				{aside}
			</h3>
			<div className="mt-1.5 divide-y divide-border overflow-hidden rounded-2xl bg-card ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
				{children}
			</div>
		</section>
	);
}

function Row({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="flex gap-4 px-4 py-2.5 text-[15px]">
			<dt className="w-28 shrink-0 text-muted">{label}</dt>
			<dd className="min-w-0 flex-1 text-right">{children}</dd>
		</div>
	);
}

function Mark({ result }: { result: CheckResult | "met" | "gap" }) {
	const ok = result === "pass" || result === "met";
	const unknown = result === "unknown";
	const Icon = ok ? IconCheck : unknown ? IconQuestion : IconX;
	return (
		<span
			className={cx(
				"mt-0.5 grid size-5 shrink-0 place-items-center rounded-full",
				ok
					? "bg-success-soft text-success"
					: unknown
						? "bg-fill text-muted"
						: "bg-danger-soft text-danger",
			)}
		>
			<Icon className="size-3" strokeWidth={2.4} />
			<span className="sr-only">
				{ok ? "Met" : unknown ? "Not known" : "Gap"}
			</span>
		</span>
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
	const language = useDemoSelect((s) => s.language) ?? "hi";

	useEffect(() => {
		if (!tender) return;
		markSeen([tender.id]);
		setFocus(tender.id);
		closeRef.current?.focus();
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [tender, onClose]);

	const e = tender ? eligibility(tender, SAMPLE_CREDENTIALS) : null;
	const r = tender ? reasons(tender) : null;
	const b = tender?.bid ?? null;

	return (
		<AnimatePresence>
			{tender && e && r && (
				<>
					<motion.div
						key="scrim"
						className="fixed inset-0 z-40 bg-black/25 backdrop-blur-[2px]"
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
						className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col bg-surface shadow-[0_0_60px_rgba(0,0,0,0.18)] dark:bg-[#111113]"
						initial={{ x: "100%" }}
						animate={{ x: 0 }}
						exit={{ x: "100%" }}
						transition={{ type: "spring", bounce: 0, duration: 0.38 }}
					>
						<div className="flex items-start gap-3 px-5 pb-4 pt-5">
							<div className="min-w-0 flex-1">
								<p className="text-[13px] text-muted">{sourceLine(tender)}</p>
								<h2
									id="tender-title"
									className="mt-1 text-[20px] font-semibold leading-snug"
								>
									{tender.title}
								</h2>
								<p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
									<MatchScore score={tender.score} band={tender.band} />
									<span>{BAND_LABEL[tender.band]}</span>
									{b && (
										<span className="font-medium text-ink">
											<StatusLabel status={b.bid_status} />
										</span>
									)}
									{tender.status === "not_for_us" && <span>Not for us</span>}
									<FlagText flags={tender.flags} />
								</p>
							</div>
							<button
								ref={closeRef}
								type="button"
								onClick={onClose}
								className="grid size-8 shrink-0 place-items-center rounded-full bg-fill text-muted hover:text-ink"
								aria-label="Close"
							>
								<IconX className="size-4" />
							</button>
						</div>

						<div className="flex-1 space-y-6 overflow-y-auto px-5 pb-6">
							<p className="text-[15px] leading-relaxed text-muted">
								{tender.summary}
							</p>

							<Group title="Details">
								<dl className="divide-y divide-border">
									<Row label="Buyer">{tender.authority}</Row>
									<Row label="Portal">{PORTAL_NAME[tender.portal]}</Row>
									<Row label="Value">{inr(tender.value)}</Row>
									<Row label="EMD">{inr(tender.emd)}</Row>
									<Row label="Last date">
										{shortDate(tender.closing_at)} ·{" "}
										<span
											className={
												isUrgent(tender.days_to_close)
													? "text-danger"
													: "text-muted"
											}
										>
											{daysLeftText(tender.days_to_close)}
										</span>
									</Row>
									<Row label="Location">{placeLine(tender)}</Row>
									<Row label="Reference">{tender.reference}</Row>
								</dl>
							</Group>

							{tender.status === "not_for_us" && tender.nfu_reason_code && (
								<Group title="Set aside">
									<p className="px-4 py-3 text-[15px]">
										{NFU_REASONS[tender.nfu_reason_code]}
										{tender.nfu_comment ? ` (“${tender.nfu_comment}”)` : ""}
									</p>
								</Group>
							)}

							{b && (
								<Group title="Our bid">
									<dl className="divide-y divide-border">
										<Row label="Bid">{b.bid_id}</Row>
										<Row label="Status">
											<StatusLabel status={b.bid_status} />
										</Row>
										{b.decision && (
											<Row label="Decision">
												{b.decision === "go" ? "Go" : "No-Go"}
												{b.decision_reason ? ` · “${b.decision_reason}”` : ""}
											</Row>
										)}
										{b.agent_job && (
											<Row label="Bid Manager">
												Since {dateTime(b.agent_job.started_at)}
												{b.agent_job.mode === "sample" ? " (sample)" : ""}
											</Row>
										)}
										{b.submitted_at && (
											<Row label="Submitted">{dateTime(b.submitted_at)}</Row>
										)}
										{b.result === "won" && b.awarded_value && (
											<Row label="Won at">{inr(b.awarded_value)}</Row>
										)}
										{b.result === "lost" && b.our_rank && (
											<Row label="Our rank">L{b.our_rank}</Row>
										)}
										<Row label="EMD">
											{b.emd_paid
												? b.emd_returned
													? "Paid, returned"
													: "Paid, not back yet"
												: "Not paid"}
										</Row>
									</dl>
								</Group>
							)}

							<Group
								title="Eligibility"
								aside={
									<span className={e.eligible ? "text-success" : "text-warn"}>
										{e.eligible
											? "Eligible"
											: `${e.gaps.length} gap${e.gaps.length === 1 ? "" : "s"}`}
									</span>
								}
							>
								<ul className="divide-y divide-border">
									{[...e.gaps, ...e.items.filter((i) => i.met)].map((i) => (
										<li key={i.key} className="flex gap-3 px-4 py-3">
											<Mark result={i.met ? "met" : "gap"} />
											<span className="min-w-0 flex-1 text-[15px]">
												<span className="font-medium">{PQ_LABEL[i.key]}</span>
												<span className="block text-[13px] text-muted">
													{pqDetail(i.key, i.data)}
												</span>
												{!i.met && PQ_FIX[i.key] && (
													<span className="mt-1 block text-[13px]">
														To close it: {PQ_FIX[i.key]}
													</span>
												)}
											</span>
										</li>
									))}
								</ul>
							</Group>

							<Group title="Why this match %">
								<ul className="divide-y divide-border">
									{[...r.failed, ...r.unknown, ...r.passed].map((c) => (
										<li key={c.name} className="flex gap-3 px-4 py-3">
											<Mark result={c.result} />
											<span className="min-w-0 flex-1 text-[15px]">
												<span className="font-medium">
													{CHECK_LABEL[c.name] ?? c.name}
												</span>
												<span className="block text-[13px] text-muted">
													{c.detail}
												</span>
											</span>
										</li>
									))}
								</ul>
							</Group>

							{tender.corrigenda.length > 0 && (
								<Group title="Corrigenda">
									<ul className="divide-y divide-border">
										{tender.corrigenda.map((c) => (
											<li key={c.number} className="px-4 py-3 text-[15px]">
												<span className="font-medium">
													Corrigendum {c.number}
												</span>
												<span className="text-[13px] text-muted">
													{" "}
													· {dateTime(c.date)}
												</span>
												<span className="block text-[13px] text-muted">
													{c.summary}
												</span>
											</li>
										))}
									</ul>
								</Group>
							)}

							{tender.documents.length > 0 && (
								<Group title="Documents">
									<p className="px-4 py-3 text-[15px]">
										{tender.documents.join(" · ")}
									</p>
								</Group>
							)}
						</div>

						<div className="border-t border-border bg-background/80 px-5 py-4 backdrop-blur-xl">
							<Button
								variant="primary"
								size="lg"
								className="w-full"
								onClick={listenHere}
							>
								<IconMic className="size-4" />
								Ask about it by voice
							</Button>
							<div className="mt-3 flex flex-wrap justify-center gap-1.5">
								{(["keep", "eligible", "go"] as const).map((k) => (
									<button
										key={k}
										type="button"
										onClick={() => askHere(sampleText(k, language))}
										className="h-8 rounded-full bg-card px-3 text-[13px] ring-1 ring-black/[0.08] hover:bg-fill dark:ring-white/10"
										lang={language}
									>
										“{sampleText(k, language)}”
									</button>
								))}
							</div>
						</div>
					</motion.aside>
				</>
			)}
		</AnimatePresence>
	);
}
