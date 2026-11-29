"use client";
// The next two weeks, day by day, with a dot for each open tender closing that day. Tapping a day asks
// "3 December ko kaun se tender band ho rahe hain?" in the chosen language, exactly as if it were spoken,
// and the answer reads them out. Today and the next two days are red when something closes.
import { closingByDay } from "@/domain/today";
import type { Language, ScoredTender } from "@/domain/types";
import { closingQuestion, dayFromToday } from "@/language/dates";
import { cx } from "../ui";

const WEEKDAY = new Intl.DateTimeFormat("en-IN", {
	weekday: "short",
	timeZone: "Asia/Kolkata",
});
const DATE = new Intl.DateTimeFormat("en-IN", {
	day: "numeric",
	timeZone: "Asia/Kolkata",
});
const MONTH = new Intl.DateTimeFormat("en-IN", {
	month: "short",
	timeZone: "Asia/Kolkata",
});
const LONG = new Intl.DateTimeFormat("en-IN", {
	weekday: "long",
	day: "numeric",
	month: "long",
	timeZone: "Asia/Kolkata",
});

export function DeadlineStrip({
	tenders,
	language,
	onAsk,
	days = 14,
	className,
}: {
	tenders: ScoredTender[];
	language: Language;
	onAsk: (question: string) => void;
	days?: number;
	className?: string;
}) {
	const byDay = closingByDay(tenders, days);
	const total = byDay.reduce((n, d) => n + d.tenders.length, 0);
	return (
		<section aria-label="Closing in the next two weeks" className={className}>
			<h3 className="flex items-baseline justify-between px-1 text-[13px] font-medium text-muted">
				Closing in the next two weeks
				<span className="font-normal">
					{total} tender{total === 1 ? "" : "s"}
					<span className="hidden sm:inline"> · tap a day to hear them</span>
				</span>
			</h3>
			<ol className="mt-1.5 flex gap-1 overflow-x-auto rounded-2xl bg-card p-1.5 ring-1 ring-black/[0.06] [scrollbar-width:none] dark:ring-white/[0.08]">
				{byDay.map(({ days: d, tenders: list }) => {
					const date = new Date(dayFromToday(d));
					const n = list.length;
					const urgent = n > 0 && d <= 2;
					const firstOfMonth = d === 0 || date.getUTCDate() === 1;
					const label = `${d === 0 ? "Today, " : d === 1 ? "Tomorrow, " : ""}${LONG.format(date)}: ${
						n ? `${n} tender${n === 1 ? "" : "s"} close` : "nothing closes"
					}`;
					return (
						<li key={d} className="min-w-[3.1rem] flex-1">
							<button
								type="button"
								aria-label={label}
								title={`“${closingQuestion(d, language)}”`}
								onClick={() => onAsk(closingQuestion(d, language))}
								className={cx(
									"flex w-full flex-col items-center rounded-xl px-1 pb-2 pt-1.5 transition-colors",
									d === 0 ? "bg-voice-soft" : "hover:bg-fill",
								)}
							>
								<span
									className={cx(
										"text-[10px] font-semibold uppercase tracking-wide",
										firstOfMonth ? "text-voice" : "text-transparent",
									)}
									aria-hidden
								>
									{MONTH.format(date)}
								</span>
								<span className="text-[11px] text-muted">
									{d === 0 ? "Today" : WEEKDAY.format(date)}
								</span>
								<span
									className={cx(
										"text-[17px] font-semibold tabular-nums leading-tight",
										d === 0 && "text-voice",
										n === 0 && d !== 0 && "text-ink/45",
									)}
								>
									{DATE.format(date)}
								</span>
								<span
									className="mt-1 flex h-2 items-center gap-0.5"
									aria-hidden
								>
									{list.slice(0, 3).map((t) => (
										<span
											key={t.id}
											className={cx(
												"size-1.5 rounded-full",
												urgent ? "bg-danger" : "bg-voice-solid",
											)}
										/>
									))}
									{n > 3 && (
										<span
											className={cx(
												"text-[10px] font-semibold leading-none",
												urgent ? "text-danger" : "text-voice",
											)}
										>
											+{n - 3}
										</span>
									)}
								</span>
							</button>
						</li>
					);
				})}
			</ol>
		</section>
	);
}
