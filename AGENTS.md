# AGENTS.md: BidByVoice

Rules for every coding agent (Claude Code, Codex, Cursor, OpenCode) working in this repository.

## What this is

BidByVoice: government tenders by voice for India's small businesses. A prototype for the
"India Runs on Voice" hackathon. Requirements live in AIWorkLayer, project **BidByVoice (BBV)**;
the build plan is in `.ai/specs/`.

## Rules (do not break)

1. **Commits.** Commit every change as soon as it is made, in small commits (one logical change each).
   The message says only what was changed, for example "Add sample tender data". Never mention AI,
   an assistant or a tool, and add no `Co-Authored-By` or "Generated with" lines. The same applies to
   pull request descriptions.
2. **Branches.** Work on `dev`. `main` receives tested merges from `dev`. Push only when asked.
3. **The product's own name only.** The app, code, README, docs, deck and video say "BidByVoice".
   Our existing bid-management product is never named; call it "the bid platform". Settings for it
   use neutral names (`BID_PLATFORM_URL`, `BID_PLATFORM_TOKEN`, `BID_PLATFORM_WORKSPACE`).
4. **Only code written for the hackathon.** Nothing is copied from our other products. Their look
   and feel may inspire this one; the code is written here.
5. **Runs with no keys.** `docker compose up` shows the app on port 3000 with no `.env`. A feature
   that needs a key says "key not set" and the rest keeps working. `.env.example` lists every
   variable with a placeholder. No secrets in the repository.
6. **Prototype on sample data.** Built-in sample data is the default. Field and status names follow
   the bid platform's, so a later connection is a mapping, not a redesign.
7. **Voice first.** Every instruction can be given by speaking. Every change is read back and saved
   only after a spoken yes. Nothing is guessed: a missing tender, amount or reason is asked for.
8. **One module at a time.** Build Module 1 ("Find bids for your company") first, as the spec in
   `.ai/specs/` sets out, and start the next module only when asked.
9. **Tested.** Understanding rules and the core flows have unit tests (`pnpm test`) and end-to-end tests
   in a real browser with a fake speech engine (`BASE_URL=http://localhost:3000 pnpm e2e`). Run them
   before each commit that changes behaviour.

## Skills

Developer skills are in `.claude/skills` (`.agents/skills` links to it). See
`.claude/skills/SOURCES.md` for what each is for and how to read the `om-*` skills here.
