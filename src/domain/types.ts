// Domain types. Field and status names follow the bid platform's matcher, so a later connection is a mapping.

export type Portal = "APTS" | "TGTS" | "GeM" | "CPPP";

export const PORTAL_NAME: Record<Portal, string> = {
	APTS: "Andhra Pradesh Technology Services",
	TGTS: "Telangana Technology Services",
	GeM: "Government e-Marketplace",
	CPPP: "Central Public Procurement Portal",
};

export type StateName =
	| "Telangana"
	| "Andhra Pradesh"
	| "Karnataka"
	| "Tamil Nadu";

/** Where a matched tender is in its life on this list. */
export type TenderStatus = "new" | "seen" | "kept" | "not_for_us" | "archived";

export type NfuReasonCode =
	| "not_our_category"
	| "value_too_low"
	| "value_too_high"
	| "outside_regions"
	| "too_little_time"
	| "brand_specific"
	| "eligibility"
	| "other";

export const NFU_REASONS: Record<NfuReasonCode, string> = {
	not_our_category: "Not our category",
	value_too_low: "Value too low",
	value_too_high: "Value too high",
	outside_regions: "Outside our regions",
	too_little_time: "Too little time",
	brand_specific: "Brand-specific / OEM-locked",
	eligibility: "Eligibility we cannot meet",
	other: "Other",
};

export type Thresholds = { matched: number; related: number };

/** What the company does and which tenders it wants (C10). */
export type Profile = {
	company_name: string;
	/** What we do: words that make a tender relevant. */
	keywords_include: string[];
	/** What we don't do: words that make a tender irrelevant. */
	keywords_exclude: string[];
	states: StateName[];
	portals: Portal[];
	/** Rupees. */
	value_min: number | null;
	value_max: number | null;
	emd_max: number | null;
	min_days_to_close: number;
	thresholds: Thresholds;
};

export type Corrigendum = { number: string; date: string; summary: string };

/** Where a bid is (the bid platform's bid status names). */
export type BidStatus =
	| "draft"
	| "details_complete"
	| "pq_fix_loop"
	| "pq_eligible"
	| "tq_fix_loop"
	| "tq_cleared"
	| "financial_complete"
	| "go"
	| "no_go"
	| "submitted"
	| "under_evaluation"
	| "awarded"
	| "lost"
	| "cancelled";

export const BID_STATUS_LABEL: Record<BidStatus, string> = {
	draft: "Draft",
	details_complete: "Details complete",
	pq_fix_loop: "Fixing eligibility",
	pq_eligible: "Eligible",
	tq_fix_loop: "Fixing technical",
	tq_cleared: "Technical cleared",
	financial_complete: "Price ready",
	go: "Go",
	no_go: "No-Go",
	submitted: "Submitted",
	under_evaluation: "Under evaluation",
	awarded: "Awarded",
	lost: "Lost",
	cancelled: "Cancelled",
};

export type BidResult = "awaiting" | "won" | "lost" | "cancelled";

/** A tender we are bidding on (after "keep"): decision, submission, result, EMD. */
export type Bid = {
	bid_id: string;
	bid_status: BidStatus;
	decision: "go" | "no_go" | null;
	decision_reason: string | null;
	decided_at: string | null;
	submitted_at: string | null;
	result: BidResult;
	awarded_value: number | null;
	our_rank: number | null;
	emd_paid: boolean;
	emd_returned: boolean;
	/** The Bid Manager agent working on this bid (C9). */
	agent_job: AgentJob | null;
};

/** A Bid Manager job. "sample": recorded in this prototype; "live": started on the bid platform. */
export type AgentJob = {
	job_id: string;
	started_at: string;
	mode: "sample" | "live";
};

/** What the company can show for pre-qualification (C4). */
export type Credentials = {
	/** Average annual turnover of the last three years, rupees. */
	avg_turnover: number;
	/** Completed works, by subject keyword. */
	experience: Array<{
		keyword: string;
		value: number;
		buyer: string;
		year: number;
	}>;
	/** Subjects for which an OEM has authorised us. */
	oem_tieups: string[];
	iso_9001: boolean;
	/** Registered as a micro or small enterprise (EMD exemption). */
	mse: boolean;
	/** States where we have an office or service centre. */
	offices: StateName[];
};

export type RequestStatus = "pending" | "approved" | "rejected";

/** Something an agent asks the user to approve (C6). */
export type PendingRequest = {
	id: string;
	tender_id: string;
	agent: string;
	ask: Record<Language, string>;
	status: RequestStatus;
	asked_at: string;
	answered_at: string | null;
};

export type MatchedTender = {
	id: string;
	portal: Portal;
	portal_tender_id: string;
	title: string;
	/** The buyer's full name. */
	authority: string;
	/** What people call the buyer when they speak ("GHMC"). */
	buyer_short: string;
	/** Other spoken names for the buyer, in any script. */
	buyer_aliases: string[];
	reference: string;
	url: string;
	published_at: string;
	closing_at: string;
	/** Rupees. */
	value: number;
	emd: number;
	category: string;
	location: string;
	state: StateName;
	summary: string;
	/** Normalised subject words used for matching ("cctv", "networking"). */
	keywords: string[];
	flags: string[];
	corrigenda: Corrigendum[];
	documents: string[];
	status: TenderStatus;
	seen_at: string | null;
	kept_at: string | null;
	nfu_reason_code: NfuReasonCode | null;
	nfu_comment: string | null;
	first_seen_at: string;
	last_changed_at: string;
	/** Not found yet: released by "search now" (C13). */
	held_back: boolean;
	/** Set once we bid on it (kept tenders). */
	bid: Bid | null;
};

export type CheckResult = "pass" | "fail" | "unknown";

export type CheckName =
	| "category"
	| "excluded"
	| "value"
	| "emd"
	| "location"
	| "time";

export type Check = {
	name: CheckName;
	result: CheckResult;
	/** A short English line for the screen. Spoken wording is built from `data` per language. */
	detail: string;
	/** The facts behind the result (amounts in rupees, days, matched words). */
	data: Record<string, number | string | string[] | null>;
	/** How much this check added to the score. */
	points: number;
};

export type Band = "matched" | "related" | "low";

export const BAND_LABEL: Record<Band, string> = {
	matched: "Matched",
	related: "Related",
	low: "Low relevance",
};

/** A tender with its score worked out from the profile (never stored). */
export type ScoredTender = MatchedTender & {
	score: number;
	band: Band;
	checks: Check[];
	days_to_close: number;
};

export type Language = "hi" | "te" | "kn" | "en";

/**
 * The languages offered in the picker, one at a time: English, Telugu, Hindi. Hindi still understands English
 * words mixed in, as people speak. Kannada support is kept in the engine but not offered.
 */
export const OFFERED_LANGUAGES: Language[] = ["en", "te", "hi"];

export const LANGUAGE_LABEL: Record<Language, string> = {
	hi: "हिंदी",
	te: "తెలుగు",
	kn: "ಕನ್ನಡ",
	en: "English",
};

/** BCP 47 tags for speech recognition and voices. */
export const LANGUAGE_TAG: Record<Language, string> = {
	hi: "hi-IN",
	te: "te-IN",
	kn: "kn-IN",
	en: "en-IN",
};

export type ActivitySource = "voice" | "live" | "tapped" | "typed" | "screen";

/** One line of the activity log (F10). `before` / `after` let a change be undone. */
export type Activity = {
	id: string;
	at: string;
	heard: string;
	source: ActivitySource;
	language: Language;
	action: string;
	tender_id: string | null;
	before:
		| Partial<MatchedTender>
		| Partial<Profile>
		| Partial<PendingRequest>
		| null;
	after:
		| Partial<MatchedTender>
		| Partial<Profile>
		| Partial<PendingRequest>
		| null;
	kind: "tender" | "profile" | "request" | "demo";
};
