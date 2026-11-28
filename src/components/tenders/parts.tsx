// Small pieces shared by the Tenders screen, its panel and Talk: the match score, flags, filter chips and
// source and place lines. Colour always comes with words.
import type { TenderFilter } from "@/domain/filters";
import { inrShort } from "@/domain/format";
import { BAND_LABEL, type Band, type ScoredTender } from "@/domain/types";
import { IconFlag } from "../icons";
import { cx } from "../ui";

/** Plain words for each part of the filter, as chips. */
export function filterChips(
	f: TenderFilter,
): Array<{ key: string; label: string }> {
	const chips: Array<{ key: string; label: string }> = [];
	if (f.value_min !== null)
		chips.push({
			key: "value_min",
			label: `Value from ${inrShort(f.value_min)}`,
		});
	if (f.value_max !== null)
		chips.push({
			key: "value_max",
			label: `Value up to ${inrShort(f.value_max)}`,
		});
	if (f.closes_within !== null)
		chips.push({
			key: "closes_within",
			label:
				f.closes_within === 0
					? "Closing today"
					: `Closing within ${f.closes_within} days`,
		});
	if (f.portals.length)
		chips.push({ key: "portals", label: `Portal: ${f.portals.join(", ")}` });
	if (f.states.length)
		chips.push({ key: "states", label: `State: ${f.states.join(", ")}` });
	if (f.keyword) chips.push({ key: "keyword", label: `“${f.keyword}”` });
	// Spoken sorts show as chips; a sort from a column header shows on the column instead.
	if (!f.order && f.sort === "closing")
		chips.push({ key: "sort", label: "Closing soonest first" });
	if (!f.order && f.sort === "value")
		chips.push({ key: "sort", label: "Biggest first" });
	return chips;
}

/** "GHMC · TGTS · TGTS-2026-1219": buyer, portal and tender number, without repeating a name. */
export function sourceLine(
	t: Pick<ScoredTender, "buyer_short" | "portal" | "portal_tender_id">,
	withId = true,
): string {
	return [
		t.buyer_short,
		t.portal !== t.buyer_short ? t.portal : null,
		withId ? t.portal_tender_id : null,
	]
		.filter(Boolean)
		.join(" · ");
}

/** "Hyderabad, Telangana", or just the location when it already names the state. */
export function placeLine(t: Pick<ScoredTender, "location" | "state">): string {
	return t.location.includes(t.state)
		? t.location
		: `${t.location}, ${t.state}`;
}

const DOT: Record<Band, string> = {
	matched: "bg-success",
	related: "bg-warn",
	low: "bg-muted/50",
};

/** "● 95%": the match as a quiet number with a small band dot; the band name is read by screen readers. */
export function MatchScore({ score, band }: { score: number; band: Band }) {
	return (
		<span className="inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums">
			<span aria-hidden className={cx("size-1.5 rounded-full", DOT[band])} />
			<span className="font-medium">{score}%</span>
			<span className="sr-only">{BAND_LABEL[band]}</span>
		</span>
	);
}

/** Flags as quiet text: "Corrigendum issued · Brand-specific". */
export function FlagText({ flags }: { flags: string[] }) {
	if (!flags.length) return null;
	return (
		<span className="inline-flex flex-wrap items-center gap-x-2 text-[12px]">
			{flags.map((f) => (
				<span
					key={f}
					className={cx(
						"inline-flex items-center gap-1",
						f === "Brand-specific" ? "text-warn" : "text-muted",
					)}
				>
					<IconFlag className="size-3" />
					{f}
				</span>
			))}
		</span>
	);
}
