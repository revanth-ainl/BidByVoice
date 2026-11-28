// Pre-qualification (C4): is the company eligible for a tender, and what closes each gap?
// The usual government PQ criteria, checked against the company's credentials. A gap is something to fix,
// not a dead end: each one says what would close it.
import type { Credentials, MatchedTender } from "./types";

export type PqKey =
	| "turnover"
	| "experience"
	| "oem"
	| "iso"
	| "office"
	| "emd";

export type PqItem = {
	key: PqKey;
	met: boolean;
	/** Facts for the wording (amounts in rupees). */
	data: Record<string, number | string | boolean | null>;
};

export type Eligibility = {
	eligible: boolean;
	items: PqItem[];
	gaps: PqItem[];
};

/** Subjects where the buyer asks for the maker's (OEM's) authorisation letter. */
const NEEDS_OEM = new Set([
	"cctv",
	"networking",
	"wifi",
	"firewall",
	"server",
	"it hardware",
	"ups",
	"biometric",
]);

const ISO_FROM = 50_00_000;
const TURNOVER_SHARE = 0.3;

export function eligibility(t: MatchedTender, c: Credentials): Eligibility {
	const items: PqItem[] = [];

	// Average turnover: at least 30% of the tender value.
	const needTurnover = Math.round((t.value * TURNOVER_SHARE) / 1000) * 1000;
	items.push({
		key: "turnover",
		met: c.avg_turnover >= needTurnover,
		data: { need: needTurnover, have: c.avg_turnover },
	});

	// Similar work: one of 80%, two of 50% or three of 40% of the value.
	const works = c.experience
		.filter((e) => t.keywords.includes(e.keyword))
		.map((e) => e.value)
		.sort((a, b) => b - a);
	const v = t.value;
	const expMet =
		(works[0] ?? 0) >= 0.8 * v ||
		(works[1] ?? 0) >= 0.5 * v ||
		(works[2] ?? 0) >= 0.4 * v;
	items.push({
		key: "experience",
		met: expMet,
		data: {
			need_one: Math.round(0.8 * v),
			need_two: Math.round(0.5 * v),
			best: works[0] ?? null,
			count: works.length,
		},
	});

	// OEM authorisation for equipment tenders.
	const equipment = t.keywords.filter((k) => NEEDS_OEM.has(k));
	if (equipment.length) {
		const covered = equipment.some((k) => c.oem_tieups.includes(k));
		items.push({
			key: "oem",
			met: covered,
			data: { subject: equipment[0] },
		});
	}

	// ISO 9001 for larger tenders.
	if (v >= ISO_FROM) items.push({ key: "iso", met: c.iso_9001, data: {} });

	// A service centre in the state, for state-portal tenders outside our states.
	if (t.portal === "APTS" || t.portal === "TGTS")
		items.push({
			key: "office",
			met: c.offices.includes(t.state),
			data: { state: t.state },
		});

	// EMD: micro and small enterprises are exempt.
	items.push({ key: "emd", met: true, data: { mse: c.mse, emd: t.emd } });

	const gaps = items.filter((i) => !i.met);
	return { eligible: gaps.length === 0, items, gaps };
}
