// The eligibility (pre-qualification) checks in plain words: their names, the facts behind each, and what
// closes a gap. Shared by the tender panel and the homepage showcase.
import type { PqKey } from "@/domain/eligibility";
import { inrShort } from "@/domain/format";

export const PQ_LABEL: Record<PqKey, string> = {
	turnover: "Average turnover",
	experience: "Similar work",
	oem: "OEM authorisation letter",
	iso: "ISO 9001",
	office: "Service centre in the state",
	emd: "EMD",
};

export const PQ_FIX: Partial<Record<PqKey, string>> = {
	turnover: "Add a consortium partner's turnover.",
	experience:
		"Ask in a pre-bid query to accept two works of 50%, or bid as a JV with a partner who has the certificate.",
	oem: "Ask the OEM for an authorisation letter for this tender.",
	iso: "Renew the certificate.",
	office:
		"Give an undertaking to open a service centre within 30 days of award.",
};

export function pqDetail(key: PqKey, d: Record<string, unknown>): string {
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
