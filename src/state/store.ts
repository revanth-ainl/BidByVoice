// The demo state: one sample company, kept in this browser (localStorage). No sign-in, no server.
// A tiny external store so React screens and the conversation engine read and change the same state.

import { useMemo, useSyncExternalStore } from "react";
import { DEFAULT_FILTER, type TenderFilter } from "@/domain/filters";
import { SAMPLE_PROFILE, sampleRequests, sampleTenders } from "@/domain/sample";
import { scoreAll } from "@/domain/scoring";
import type {
	Activity,
	ActivitySource,
	Language,
	MatchedTender,
	PendingRequest,
	Profile,
	ScoredTender,
} from "@/domain/types";
import { cleanChoice, listenLanguage } from "@/language/detect";

// v2: sample bids and requests were added; older saved demos start fresh.
const STORAGE_KEY = "bbv-demo-v2";

export type DemoState = {
	version: 1;
	started_at: string;
	profile: Profile;
	tenders: MatchedTender[];
	/** What the agents are waiting on (C6). */
	requests: PendingRequest[];
	activity: Activity[];
	/** The language the user speaks (one, picked from the list). */
	languages: Language[];
	/** The language of the current turn: the one the user last spoke in, so the answer matches. */
	language: Language;
	last_search_at: string | null;
	guide_closed: boolean;
	/** What the Tenders screen shows; set by tabs and by spoken filters, so screen and speech agree. */
	filter: TenderFilter;
};

function seed(now = new Date()): DemoState {
	return {
		version: 1,
		started_at: now.toISOString(),
		profile: structuredClone(SAMPLE_PROFILE),
		tenders: sampleTenders(now),
		requests: sampleRequests(now),
		activity: [],
		languages: ["hi"],
		language: "hi",
		last_search_at: new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString(),
		guide_closed: false,
		filter: DEFAULT_FILTER,
	};
}

let state: DemoState | null = null;
const listeners = new Set<() => void>();

function load(): DemoState {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (raw) {
			const parsed = JSON.parse(raw) as DemoState;
			if (parsed?.version === 1 && Array.isArray(parsed.tenders))
				return {
					...seed(),
					...parsed,
					filter: parsed.filter ?? DEFAULT_FILTER,
					requests: parsed.requests ?? sampleRequests(),
					// One language at a time: an older saved pair keeps its first offered language.
					languages: cleanChoice(parsed.languages ?? [parsed.language ?? "hi"]),
					language: cleanChoice(
						parsed.languages ?? [parsed.language ?? "hi"],
					)[0],
				};
		}
	} catch {
		// Unreadable or blocked storage: start fresh.
	}
	return seed();
}

function persist(next: DemoState) {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
	} catch {
		// Private mode or full storage: the state still works for this visit.
	}
}

function emit() {
	for (const l of listeners) l();
}

export function getState(): DemoState {
	if (!state) state = load();
	return state;
}

export function setState(update: (s: DemoState) => DemoState) {
	state = update(getState());
	persist(state);
	emit();
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	// Another tab changed the demo: follow it.
	const onStorage = (e: StorageEvent) => {
		if (e.key === STORAGE_KEY) {
			state = load();
			emit();
		}
	};
	window.addEventListener("storage", onStorage);
	return () => {
		listeners.delete(listener);
		window.removeEventListener("storage", onStorage);
	};
}

/** The demo state in React. `null` during server rendering and the first client render. */
export function useDemo(): DemoState | null {
	return useSyncExternalStore(subscribe, getState, () => null);
}

/**
 * One slice of the demo state, re-rendering only when it changes. `pick` must return a primitive or a
 * value stored in the state (not a new array or object), or React will re-render without end.
 */
export function useDemoSelect<T>(pick: (s: DemoState) => T): T | null {
	return useSyncExternalStore(
		subscribe,
		() => pick(getState()),
		() => null,
	);
}

/** Every found tender, scored against the current profile, best first. */
export function useScored(): ScoredTender[] | null {
	const tenders = useDemoSelect((s) => s.tenders);
	const profile = useDemoSelect((s) => s.profile);
	return useMemo(
		() => (tenders && profile ? scoreAll(tenders, profile) : null),
		[tenders, profile],
	);
}

export function setFilter(update: (f: TenderFilter) => TenderFilter) {
	setState((s) => ({ ...s, filter: update(s.filter) }));
}

// ── Changes ────────────────────────────────────────────────────────────────────────────────────

let counter = 0;
function newId() {
	counter += 1;
	return `a${Date.now().toString(36)}${counter}`;
}

type LogInput = {
	heard: string;
	source: ActivitySource;
	action: string;
	tender_id?: string | null;
	before?: Activity["before"];
	after?: Activity["after"];
	kind?: Activity["kind"];
};

function entry(s: DemoState, input: LogInput): Activity {
	return {
		id: newId(),
		at: new Date().toISOString(),
		heard: input.heard,
		source: input.source,
		language: s.language,
		action: input.action,
		tender_id: input.tender_id ?? null,
		before: input.before ?? null,
		after: input.after ?? null,
		kind: input.kind ?? "tender",
	};
}

/** Change one tender and log it in the same step, keeping what it was so it can be undone. */
export function changeTender(
	id: string,
	patch: Partial<MatchedTender>,
	log: Omit<LogInput, "before" | "after" | "tender_id">,
) {
	setState((s) => {
		const current = s.tenders.find((t) => t.id === id);
		if (!current) return s;
		const before: Partial<MatchedTender> = {};
		for (const key of Object.keys(patch) as Array<keyof MatchedTender>) {
			(before as Record<string, unknown>)[key] = current[key];
		}
		return {
			...s,
			tenders: s.tenders.map((t) => (t.id === id ? { ...t, ...patch } : t)),
			activity: [
				entry(s, {
					...log,
					tender_id: id,
					before,
					after: patch,
					kind: "tender",
				}),
				...s.activity,
			],
		};
	});
}

/** Change the company profile and log it. */
export function changeProfile(
	patch: Partial<Profile>,
	log: Omit<LogInput, "before" | "after" | "tender_id">,
) {
	setState((s) => {
		const before: Partial<Profile> = {};
		for (const key of Object.keys(patch) as Array<keyof Profile>) {
			(before as Record<string, unknown>)[key] = s.profile[key];
		}
		return {
			...s,
			profile: { ...s.profile, ...patch },
			activity: [
				entry(s, { ...log, before, after: patch, kind: "profile" }),
				...s.activity,
			],
		};
	});
}

/** Approve or reject a request and log it, keeping what it was so it can be undone. */
export function changeRequest(
	id: string,
	patch: Partial<PendingRequest>,
	log: Omit<LogInput, "before" | "after">,
) {
	setState((s) => {
		const current = s.requests.find((r) => r.id === id);
		if (!current) return s;
		const before: Partial<PendingRequest> = { id };
		for (const key of Object.keys(patch) as Array<keyof PendingRequest>) {
			(before as Record<string, unknown>)[key] = current[key];
		}
		return {
			...s,
			requests: s.requests.map((r) => (r.id === id ? { ...r, ...patch } : r)),
			activity: [
				entry(s, { ...log, before, after: { id, ...patch }, kind: "request" }),
				...s.activity,
			],
		};
	});
}

/** The last change that can be undone (tender or profile), if any. */
export function lastUndoable(s: DemoState): Activity | null {
	return (
		s.activity.find(
			(a) =>
				(a.kind === "tender" || a.kind === "profile" || a.kind === "request") &&
				a.before !== null,
		) ?? null
	);
}

/** Reverse the last change and log the undo itself (it is not undoable again). */
export function undoLast(
	heard: string,
	source: ActivitySource,
): Activity | null {
	const s = getState();
	const last = lastUndoable(s);
	if (!last) return null;
	setState((cur) => {
		const marked = cur.activity.map((a) =>
			a.id === last.id ? { ...a, before: null } : a,
		);
		const undo = entry(cur, {
			heard,
			source,
			action: `Undid: ${last.action}`,
			tender_id: last.tender_id,
			kind: "demo",
		});
		if (last.kind === "request") {
			const before = last.before as Partial<PendingRequest>;
			return {
				...cur,
				requests: cur.requests.map((r) =>
					r.id === before.id ? { ...r, ...before } : r,
				),
				activity: [undo, ...marked],
			};
		}
		if (last.kind === "profile") {
			return {
				...cur,
				profile: { ...cur.profile, ...(last.before as Partial<Profile>) },
				activity: [undo, ...marked],
			};
		}
		return {
			...cur,
			tenders: cur.tenders.map((t) =>
				t.id === last.tender_id
					? { ...t, ...(last.before as Partial<MatchedTender>) }
					: t,
			),
			activity: [undo, ...marked],
		};
	});
	return last;
}

/** Mark tenders as heard or opened (new → seen). Not logged: it is not a change the user made. */
export function markSeen(ids: string[]) {
	const s = getState();
	const now = new Date().toISOString();
	const toMark = new Set(
		s.tenders
			.filter((t) => ids.includes(t.id) && t.status === "new")
			.map((t) => t.id),
	);
	if (toMark.size === 0) return;
	setState((cur) => ({
		...cur,
		tenders: cur.tenders.map((t) =>
			toMark.has(t.id) ? { ...t, status: "seen", seen_at: now } : t,
		),
	}));
}

/** The language of this turn (from what was said). */
export function setLanguage(language: Language) {
	setState((s) => ({ ...s, language }));
}

/** Choose the language spoken: one at a time, from those offered. */
export function setLanguages(chosen: Language[]) {
	const languages = cleanChoice(chosen);
	setState((s) => ({
		...s,
		languages,
		language: listenLanguage(languages),
	}));
}

export function closeGuide(closed = true) {
	setState((s) => ({ ...s, guide_closed: closed }));
}

/** Start the demo again: the sample profile and tenders, an empty log. Language and guide stay. */
export function resetDemo() {
	const keep = getState();
	const fresh = seed();
	setState(() => ({
		...fresh,
		filter: DEFAULT_FILTER,
		languages: keep.languages,
		language: keep.language,
		guide_closed: keep.guide_closed,
	}));
}

/** Log something that is not a tender or profile change (a search, a reset). Not undoable. */
export function logActivity(log: {
	heard: string;
	source: ActivitySource;
	action: string;
}) {
	setState((s) => ({
		...s,
		activity: [entry(s, { ...log, kind: "demo" }), ...s.activity],
	}));
}

/**
 * "Search now" on sample data (C13): the tenders held back become found today, as new.
 * Returns the ids found (empty when everything has been found already).
 */
export function releaseHeldBack(): string[] {
	const s = getState();
	const now = new Date().toISOString();
	const found = s.tenders.filter((t) => t.held_back).map((t) => t.id);
	setState((cur) => ({
		...cur,
		last_search_at: now,
		tenders: cur.tenders.map((t) =>
			t.held_back
				? {
						...t,
						held_back: false,
						status: "new",
						first_seen_at: now,
						last_changed_at: now,
					}
				: t,
		),
	}));
	return found;
}
