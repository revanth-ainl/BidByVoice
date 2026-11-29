# BidByVoice

**Find government tenders by speaking.** For owners and bid heads of small firms who sell to
government and spend the day on the road. Hear today's matched tenders, ask why they fit, narrow the
list and hear the details, in Hindi and English mixed, Telugu, or English. No login.

A voice-first prototype for the _India Runs on Voice_ hackathon, running on built-in sample data.

## Run it

```bash
docker compose up
```

Open <http://localhost:3000>. No `.env` and no keys are needed.

Without Docker (Node 24, pnpm):

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

## Try it in one minute

1. On the homepage, press **Start without login**.
2. Allow the microphone (Chrome or Edge).
3. Tap the mic, or press the space bar, and say **"Aaj ka bid haal batao"**. The mic is on every
   screen (bottom right on a computer, the middle of the tab bar on a phone) and listens where you are.
4. Follow the suggestions: "Naye tender batao", "Aur batao", "Doosra wala match kyun hai?",
   "GHMC wale ki EMD kitni hai?", "Isko rakh lo" → "Haan".

No microphone? Tap the sample sentences, or use "Type instead". They run exactly as if spoken.

## What works today (Module 1)

|                             |                                                                                                                         |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Company profile by voice    | "Hum CCTV aur networking ka kaam karte hain, 10 lakh se 2 crore tak"; re-scores every tender                            |
| Daily briefing              | New matched tenders, the one closing soonest, corrigenda                                                                |
| Matched tenders             | Read three at a time, best first; "aur batao" for more                                                                  |
| Why it matched              | Match %, band (Matched 70+, Related 40–69, Low under 40) and each check                                                 |
| Details                     | Value, EMD, last date, buyer, portal, tender number                                                                     |
| Filters by voice            | Value, closing within, portal, state, subject, band; shown as chips on Tenders                                          |
| Keep / not for us / restore | "Isko rakh lo", "Teesra wala hamare liye nahi, value kam hai", "Wapas lao"; asks the reason if none                     |
| Search now                  | "Naye tender dhoondo" finds the tenders not seen yet                                                                    |
| Your yes first              | Every change is read back and saved only after "haan"; "nahi, 3 crore" corrects it; "wapas karo" undoes the last change |
| Never a guess               | Two tenders from one buyer, or no tender named: it asks which one                                                       |
| Languages                   | One at a time: English, Telugu or Hindi (English words mixed in are understood); amounts in lakh and crore              |
| Voice everywhere            | The mic on every screen; a voice sheet listens in place, so a spoken filter narrows the list you are looking at         |
| Deadlines by day            | A two-week strip with a dot per tender closing; tap a day or ask “3 December ko kaun se tender band ho rahe hain?”       |
| Today at a glance           | Talk opens with a big mic, six figures to tap (EMD due back, value in play) and the pipeline from match to win          |
| Screens                     | Homepage (with a showcase of real panels), Talk, Tenders (tabs, details panel), Activity log; light and dark            |

## Qualify, decide and track (Modules 2 and 3)

|                 |                                                                                                                              |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Eligibility     | "Kya hum eligible hain?": turnover, similar work, OEM letter, ISO, local office, EMD exemption; each gap with what closes it |
| Go / No-Go      | "Is mein Go karo, margin achha hai"; a decision needs a reason and asks "kis wajah se?" if none is given                     |
| Never submits   | "Submit kar do" is answered: you submit on the portal; it records what you did                                               |
| Approvals       | "Mere paas kya pending hai?", "Pehla approve karo", "Reject karo"                                                            |
| Results         | "TGTS wala tender submit ho gaya", "GHMC wala mil gaya, 42 lakh", "Haar gaye, doosre number par aaye"                        |
| Status          | "Kaun se bid chal rahe hain?", "Is hafte kaun si deadline hai?", "Kaun se EMD wapas aane hain?"                              |
| Bid platform    | Sample data in this build; the top bar says "Bid platform not connected"                                                     |
| Start the agent | "Is tender par kaam shuru karo": keeps the tender and starts the Bid Manager after your "haan" (a sample job in this build)  |
| Hands-free      | Switch it on and it listens again after every answer; two silences or "ruko" end it                                          |

## Browsers and privacy

- By default, listening uses the browser's speech recognition: **Chrome or Edge**, on `localhost` or
  `https`. Chrome sends the audio to its online speech service to turn it into text. With a paid voice
  provider (below), the recorded sentence goes to that provider instead. BidByVoice itself never stores
  audio; it keeps only the recognised text, in this browser.
- Replies are spoken with the browser's voices. If there is no voice for the chosen language, the reply
  is shown as text.
- All changes stay in this browser (localStorage). **Reset demo** in the top bar starts again.

## Voice providers: free by default, paid keys optional

Voice works with no key: the browser listens and speaks. Add a key to use a paid provider for the
languages it does best. If it fails or runs out of credit, the browser takes over and Talk says so once.

| Provider      | Listens | Speaks | Good for                                                   |
| ------------- | ------- | ------ | ---------------------------------------------------------- |
| Browser       | ✓       | ✓      | Free, no key; Chrome and Edge; voices depend on the device |
| Sarvam AI     | ✓       | ✓      | Hindi, Telugu and Hindi–English mixing                     |
| Google Cloud  | ✓       | ✓      | Hindi, Telugu and English                                  |
| Azure Speech  | ✓       | ✓      | Hindi, Telugu and English (needs the region too)           |
| ElevenLabs    |         | ✓      | Natural Hindi, Telugu and English voices                   |
| OpenAI        | ✓       |        | Accurate transcription; also **Live** voice-to-voice       |
| Deepgram      | ✓       |        | Hindi and English, with live words while you speak         |
| Google Gemini | ✓       | ✓      | One key for Hindi, Telugu and English; also **Live**       |

- **Add a key** in Settings → Voice (kept in an encrypted cookie that page scripts cannot read), or set it
  on the server in `.env` (see `.env.example`). The page only ever sees "key set" and the last characters.
- **Per language**: Settings → Voice → By language. "Automatic" picks the best provider with a key, else
  the browser. Pick a voice and press Play to hear it.
- **Test** checks a key with one cheap call: half a second of silence, or the word "Test.".
- **Fallback**: a bad key, no credit, too many requests or an outage moves to the next provider and finally
  to the browser; the provider is left out for a while (from a minute to a day, by the kind of failure).
- **Usage and cost**: seconds listened, characters spoken and Live minutes, with an estimate and an
  optional spending limit per provider.
- **Interrupting a reply** by speaking (off, with headphones, always), with a guard against the reply's
  own echo.
- **Live conversation** (off by default): one continuous conversation with a voice model, with OpenAI
  (Hindi and English) or Google Gemini (Hindi, Telugu and English). Every answer still comes from BidByVoice's own engine through a single tool, so a change
  is saved only after your spoken "haan". A session ends at its minute limit, and falls back to the normal
  voice if it fails.

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm test                               # unit tests (Vitest)
BASE_URL=http://localhost:3000 pnpm e2e # end-to-end tests (Playwright, installed Chrome) against the running app
pnpm build
```

Results (29 Nov 2026, run against a fresh clone started with `docker compose up` and no `.env`):

- **368 unit tests pass** in 12 files: Indian amounts in each language and its script; spoken amounts
  and dates; every sample sentence in Hindi, Telugu and English; tender references; scoring, bands and
  eligibility; both core flows, approvals, results, status and starting the agent; voice providers (every
  adapter against recorded responses, the resolver, keys that never leave the server, error classes, the
  voice routes, live words and Live sessions).
- **44 end-to-end tests pass** in a real browser (the 4 paid-voice tests use a test provider and run when
  the server is started with `VOICE_FAKE=1`). A fake microphone and voices stand in for speech, so
  the tests go through the real voice path (mic → words heard → understood → spoken reply → listens for
  "haan"): Module 1 by voice, the Round 2 core flow by tapping only, not-for-us with undo, approvals and
  results, hands-free, Telugu, choosing one language at a time, a browser without speech, the mic on
  every screen (the floating mic, the space bar, the tender panel, Undo in Activity, the phone tab bar),
  Tenders and Activity, saved state and Reset demo, the homepage and brand assets, the 404 page, and a
  phone.

## Submission material

|                   |                                                                                                                        |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Pitch deck        | `docs/pitch/BidByVoice-pitch.pdf` (11 pages; source `docs/pitch/deck.html`, rebuild with `node scripts/make-deck.mjs`) |
| Demo video script | `docs/demo/script.md` (3 minutes, by voice)                                                                            |
| Draft walkthrough | `BASE_URL=http://localhost:3000 node scripts/record-demo.mjs` writes `docs/demo/walkthrough.webm` (not committed)      |

## Layout

| Path                | What                                                                                |
| ------------------- | ----------------------------------------------------------------------------------- |
| `src/app/`          | Homepage and the Talk, Tenders and Activity screens                                 |
| `src/components/`   | Shell, mic button, tender rows and panel, homepage parts                            |
| `src/domain/`       | Types, sample data, scoring and bands, filters, formatting                          |
| `src/language/`     | Normalising speech, Indian amounts, phrase tables, understanding, reply wording     |
| `src/conversation/` | The dialogue: answers, "which one?", read-back, yes / no, corrections, undo         |
| `src/speech/`       | Voice: the provider catalog and resolver, browser and paid speech, Live, mic states |
| `src/state/`        | The demo state kept in the browser                                                  |
| `src/data/`         | The bid platform slot (sample data in this build)                                   |
| `tests/`            | Vitest tests for understanding, wording, scoring, eligibility and the flows         |
| `scripts/`          | Icons from the logo, the deck PDF, and the walkthrough recording                    |
| `e2e/`              | Playwright end-to-end tests with a fake speech engine                               |
| `docs/`             | Pitch deck and demo script                                                          |
| `.ai/specs/`        | The build plan                                                                      |
