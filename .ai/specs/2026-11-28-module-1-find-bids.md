# Module 1: Find bids for your company (prototype)

**Date** 28 Nov 2026 · **Status** planned · **Due** Round 2, 30 Nov 2026, 11:59 pm
**Requirements:** AIWorkLayer project BidByVoice (BBV). Task numbers below are BBV numbers.

## TLDR

- A bid head finds the tenders that fit the company **by speaking**: tells it what the company does,
  hears the briefing and the matched tenders, asks why one matched, narrows the list, hears details,
  then keeps a tender or sets it aside with a reason. Every change is read back and saved only after
  a spoken yes.
- Hindi and English mixed (Devanagari or Latin letters), Telugu second, English.
- One Next.js app on port 3000. Everything runs in the browser on built-in sample data: no server, no
  keys. Chrome's speech recognition listens, our own rules understand, the browser's voices reply.
- Look and feel from the bid platform (task 45); all code written here.
- Acceptance: the ten-step Module 1 core flow (task 35) by voice and by sample-sentence buttons.

## Scope

### In (this build)

| Area | BBV tasks |
|---|---|
| Repository, Docker, checks, README | 48, 28, 29 |
| Look and feel, app shell, three screens | 45, 26, 16 (F16 naming) |
| Sample data, demo state, reset | 25, 44 |
| Speech in and out, mic states, unsupported browsers | 43 (default mode), F1 (12), F17 (46), F13 (24) |
| Understanding: languages, amounts, tender references | F2 (13), F3 (14), F4 (15) |
| Conversation rules: ask which, read back + yes, corrections and undo, unclear audio, missing detail, short pages, how things are spoken | F5 (16), F6 (17), F9 (20), F11 (22), F12 (23), F14 (40), F15 (41) |
| Activity log | F10 (21) |
| Company profile by voice | C10 (36) |
| Daily briefing (Module 1 part: new matches, soonest closing, corrigenda) | C1 (3) |
| Matched tenders: hear, keep, not for us with a reason, restore | C2 (4) |
| Why it matched: %, band, checks | C11 (37) |
| Filter, sort, search | C12 (38) |
| Tender details | C3 (5) |
| Search now, new and seen | C13 (39) |
| Sample sentences and the one-minute guide | 47 |
| Module 1 core flow (acceptance) | 35 |

### Out (later, only when asked)

- Module 2: eligibility C4, Go / No-Go C5 with F7, approvals C6. Module 3: C7 with F8, C8. Finale: C9.
- The original Round 2 core flow (task 2) needs C4 and C5: next, if time allows.
- The live bid platform connection (task 27): only the "Sample data" state is shown in this build.
- Optional cloud speech and language model engines (task 43, optional part).
- Demo video, deck, live link (tasks 30, 31, 32).

## Design

### Architecture (all in the browser)

```
mic ─► SpeechInput ─► text + confidence ─► understand() ─► Intent ─► converse() ─► Reply + Effects
                                                                       │                 │
                                     sample-sentence button ───────────┘                 ├─► store (localStorage)
                                                                                          ├─► SpeechOutput (speak)
                                                                                          └─► screens re-render
```

| Part | Folder | What |
|---|---|---|
| Domain | `src/domain/` | Types (profile, matched tender, check, band, activity), sample data, scoring and bands, filters and sort |
| Language | `src/language/` | Normalising (scripts, Devanagari spellings of English words), numbers and Indian amounts, dates, intents and slots, tender references, phrase tables for hi / te / en |
| Conversation | `src/conversation/` | The dialogue state (last list, page, focus tender, pending change, failures), the handlers per intent, read-back, yes / no, corrections, undo, reply text per language |
| Speech | `src/speech/` | One interface with two engines: the browser's (recognition + voices) and a fake one for tests; support checks and error messages |
| State | `src/state/` | The store (profile, tenders, statuses, log, settings), saved per browser; Reset demo |
| UI | `src/app/`, `src/components/` | Shell, Talk, Tenders, Activity, mic button, cards, chips |

Pure functions in Domain, Language and Conversation (no browser objects), so they are tested with Vitest
without a browser.

### Data (mirrors the bid platform's matcher fields; task 25)

- **Profile:** `keywords_include[]`, `keywords_exclude[]`, `states[]`, `portals[]`, `value_min`, `value_max`,
  `emd_max`, `min_days_to_close` (default 3), `thresholds` `{matched: 70, related: 40}`.
- **MatchedTender:** `id`, `portal`, `portal_tender_id`, `title`, `authority` (buyer), `buyer_short`
  (e.g. "GHMC"), `reference`, `url`, `published_at`, `closing_at`, `value`, `emd`, `category`, `location`,
  `state`, `summary`, `keywords[]`, `flags[]`, `corrigenda[]`, `documents[]`, `status` (`new`, `seen`,
  `kept`, `not_for_us`, `archived`), `seen_at`, `nfu_reason_code`, `nfu_comment`, `kept_at`,
  `first_seen_at`, `last_changed_at`, `held_back` (released by "search now").
- **Score and checks** are worked out from the profile each time (not stored): category, value, EMD,
  location, days left, excluded words; each `pass | fail | unknown` with a detail. Band from the
  thresholds.
- **Activity:** `at`, `heard` (text), `source` (`voice` | `tapped` | `typed`), `language`, `action`,
  `tender_id`, `before`, `after` (for undo).

### Understanding (rules, no model)

Intents: `profile_set`, `profile_read`, `briefing`, `list` (with view and band), `more`, `why`, `filter`,
`filter_clear`, `sort`, `detail` (field: value, emd, closing, buyer, portal, id, all), `keep`,
`not_for_us` (reason), `restore`, `search_now`, `last_search`, `yes`, `no`, `correct`, `undo`, `repeat`,
`stop`, `slower`, `reset_demo`, `help`, `unknown`.

Slots: tender reference (ordinal "pehla / doosra / మొదటి", buyer name, "is / isko / ఇది"), amounts
(lakh, crore, hazaar, half and one-and-a-half, digits, words in three scripts), time spans ("is hafte",
"teen din"), portal and state names, keywords, reasons (mapped to the eight reason codes, else Other
with the words as the comment).

Each language has a phrase table; Devanagari and Telugu-script spellings of English words are mapped
to one form first.

### Conversation rules

- One pending change at a time. A change → read-back card → listen for yes / no by itself. Yes saves
  and logs; no drops it; a correction ("nahi, 45 lakh") updates the card and reads it again.
- Missing detail → one short question (which tender, what reason, what value).
- Two tenders fit → "which one" with both read out.
- Unclear twice in a row → the likely choices as buttons.
- Lists: three at a time; "aur batao" for more; the numbers shown match "pehla / doosra".
- Undo reverses the last saved change after a yes.

### UI (task 45, 26, 46, 47)

- **Shell:** sidebar (Talk, Tenders, Activity log) / bottom bar on phones; top bar with wordmark,
  language, "Sample data", Reset demo, theme.
- **Talk:** conversation, big mic with four states and the live transcript, the pending read-back card
  with Yes / No, the profile card, suggested sentences, the one-minute guide, the privacy note.
- **Tenders:** tabs Matched · Related · Low · Our tenders · Not for us; filter chips from voice; rows with
  match bar, band chip, buyer · portal · ID, value, EMD, closes (red under 3 days), flags; a row opens a
  side panel with checks, facts, corrigenda.
- **Activity log:** time, heard, source, what was done.

## Batch 1: the first ten requirements (28 Nov 2026)

No login anywhere: the app opens on a homepage, and "Start without login" goes straight to Talk.
One commit (or a few) per requirement, in this order:

| # | Requirement | BBV tasks |
|---|---|---|
| 1 | Repository setup: Next.js, Tailwind, Biome, Docker on port 3000, `.env.example` | 48, 28 |
| 2 | Look and feel and app shell (themes, sidebar / bottom bar, top bar) | 45, F16 |
| 3 | Homepage and "Start without login" | 49 |
| 4 | Sample data: profile and tenders | 25 |
| 5 | Demo state saved in the browser, Reset demo | 44 |
| 6 | Scoring, checks and bands ("why it matched") | C11 (37) |
| 7 | Tenders screen and Activity log | 26, F10 (21) |
| 8 | Understanding rules: scripts, Indian amounts, intents, tender references | F2, F3, F4, 43 |
| 9 | Speech in and out, mic states, unsupported browsers | F1, F17, F13, 43 |
| 10 | Talk: briefing, matched list in pages, details, why, sample sentences | C1, C2 (hear), C3, F14, F15, 47 |

Next batch: read-back and spoken yes, keep / not for us / restore, profile by voice, filters, search
now, corrections and undo, ask which, unclear audio, missing detail, tests.

## Batch 3: Module 2 and 3 essentials (28 Nov 2026, asked by Revanth)

| # | Requirement | BBV tasks |
|---|---|---|
| 1 | Sample bids and company credentials: running, submitted, won, lost bids; pending requests | 25 |
| 2 | Eligibility by voice with gaps and what closes them | C4 (6) |
| 3 | Go / No-Go with a reason, asked for when missing | C5 (7), F7 (18) |
| 4 | Never submit on a portal; record what was done | F8 (19) |
| 5 | Approvals: hear pending requests, approve or reject | C6 (8) |
| 6 | Submission and result: submitted, won with value, lost with rank | C7 (9) |
| 7 | Status: running bids, deadlines this week, EMDs due back | C8 (10) |
| 8 | Bid platform slot: sample data, "not connected" state | 27 |
| 9 | Screens: bid status, decision, eligibility and requests shown | 26 |
| 10 | Automated tests: understanding, amounts, scoring, both core flows | 29, 2, 35 |

## Implementation plan (each step is one or more small commits)

### Phase 1: Foundation
1. Next.js app scaffold, Tailwind, Biome, TypeScript strict, Vitest; `.gitignore`, `.env.example`.
2. Dockerfile and `docker-compose.yml` on port 3000 with a health check.
3. Theme tokens (light and dark), font, app shell with the three routes and the top bar.

### Phase 2: Domain
4. Types and the sample data set (about 15 tenders + 4 held back, one profile).
5. Scoring, checks and bands; filters and sort. Unit tests.
6. Store saved per browser, Reset demo, activity log with undo data. Unit tests.

### Phase 3: Language
7. Normalising scripts and spellings; numbers and Indian amounts; dates and spans. Unit tests.
8. Intents and slots for Hindi-English, then Telugu and English. Unit tests from the sample sentences.
9. Reply wording per language, amounts and dates spoken (F15). Unit tests.

### Phase 4: Conversation
10. Dialogue state and handlers: briefing, list and pages, why, details, filters.
11. Changes: profile, keep, not for us, restore; read-back, yes / no, corrections, undo; ask which; missing
    detail; unclear audio. Unit tests for the Module 1 core flow as text.
12. Search now and new / seen.

### Phase 5: Voice and screens
13. Speech engines (browser + fake), support checks and messages.
14. Mic button with states and live transcript; speaking, barge-in, auto-listen for yes / no.
15. Talk screen: conversation, read-back card, profile card, suggestions, guide.
16. Tenders screen with tabs, chips, rows and the side panel; Activity screen.

### Phase 6: Proof
17. Playwright: the Module 1 core flow with buttons and the fake speech engine, in Hindi-English and Telugu.
18. README (run, try, browsers, privacy, test results); naming check (no other product name).
19. Clean-clone check: `docker compose up` with no `.env`.

## Testing

- Vitest: language (each sample sentence in each script → intent and slots), amounts (task 14 examples),
  dates, scoring and bands, filters, conversation (core flow as text, read-back, no, correction, undo,
  ask which, missing detail, unclear twice).
- Playwright: task 35 steps by buttons with the fake speech engine; reload keeps state; Reset demo.
- By hand in Chrome: the core flow by voice in Hindi-English and Telugu.

## Risks

| Risk | What we do |
|---|---|
| Chrome writes Hindi speech in Devanagari, with English words spelled in Devanagari | Normalise spellings first; tests with Devanagari forms |
| No Telugu voice in the browser | Show the text and say so once (F13); Telugu recognition still works |
| Recognition needs the internet | Clear message and the buttons (F13) |
| Rules miss natural phrasing | Wide phrase tables from many sample sentences; after two misses, offer choices (F11) |
| Time (two days) | Phases in order; Module 1 only; the optional engines and Module 2 wait |

## Changelog

### 2026-11-28
- First version: scope, design and plan for Module 1.
