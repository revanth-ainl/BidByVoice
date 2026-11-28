// How amounts and dates are written on screen (F15). Spoken wording lives in src/language.

const IN_GROUPING = new Intl.NumberFormat("en-IN", {
	maximumFractionDigits: 0,
});

/** ₹2,89,26,880: the full amount in Indian digit grouping. */
export function inr(rupees: number): string {
	return `₹${IN_GROUPING.format(Math.round(rupees))}`;
}

function trim(n: number): string {
	return n.toFixed(2).replace(/\.?0+$/, "");
}

/** ₹1.85 Cr, ₹42 L, ₹57,000: short form for tables. */
export function inrShort(rupees: number): string {
	if (rupees >= 1_00_00_000) return `₹${trim(rupees / 1_00_00_000)} Cr`;
	if (rupees >= 1_00_000) return `₹${trim(rupees / 1_00_000)} L`;
	return inr(rupees);
}

const DATE = new Intl.DateTimeFormat("en-IN", {
	day: "2-digit",
	month: "short",
	timeZone: "Asia/Kolkata",
});
const DATE_TIME = new Intl.DateTimeFormat("en-IN", {
	day: "2-digit",
	month: "short",
	hour: "2-digit",
	minute: "2-digit",
	timeZone: "Asia/Kolkata",
});
const TIME = new Intl.DateTimeFormat("en-IN", {
	hour: "2-digit",
	minute: "2-digit",
	timeZone: "Asia/Kolkata",
});

export const shortDate = (iso: string) => DATE.format(new Date(iso));
export const dateTime = (iso: string) => DATE_TIME.format(new Date(iso));
export const timeOnly = (iso: string) => TIME.format(new Date(iso));

/** "Closed", "Today", "Tomorrow", "5 days left". */
export function daysLeftText(days: number): string {
	if (days < 0) return "Closed";
	if (days === 0) return "Closes today";
	if (days === 1) return "1 day left";
	return `${days} days left`;
}

/** Fewer than three days left (or today): shown in red and read out first. */
export const isUrgent = (days: number) => days >= 0 && days < 3;
