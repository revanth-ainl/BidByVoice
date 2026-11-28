# BidByVoice

**Find government tenders by speaking.** For owners and bid heads of small firms who sell to
government and spend the day on the road. Hear today's matched tenders, ask why they fit, narrow the
list and hear the details, in Hindi and English mixed, Telugu, or English. No login.

A voice-first prototype for the *India Runs on Voice* hackathon, running on built-in sample data.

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
3. Tap the mic, or press the space bar, and say **"Aaj ka bid haal batao"**.
4. Follow the suggestions: "Naye tender batao", "Aur batao", "Doosra wala match kyun hai?",
   "Sirf 50 lakh se upar wale", "GHMC wale ki EMD kitni hai?".

No microphone? Tap the sample sentences, or use "Type instead". They run exactly as if spoken.

## What works today (Module 1, first batch)

| | |
|---|---|
| Daily briefing | New matched tenders, the one closing soonest, corrigenda |
| Matched tenders | Read three at a time, best first; "aur batao" for more |
| Why it matched | Match %, band (Matched 70+, Related 40–69, Low under 40) and each check |
| Details | Value, EMD, last date, buyer, portal, tender number |
| Filters by voice | Value, closing within, portal, state, subject, band; shown as chips on Tenders |
| "Which one?" | Two tenders from one buyer: it asks instead of guessing |
| Languages | Hindi + English (Devanagari or Latin letters), Telugu, English; amounts in lakh and crore |
| Screens | Homepage, Talk, Tenders (tabs, details panel), Activity log; light and dark |

Coming next: keep a tender, set one aside with a reason, restore, change the profile and search now,
each read back and saved only after your spoken "haan"; corrections and undo.

## Browsers and privacy

- Listening uses the browser's speech recognition: **Chrome or Edge**, on `localhost` or `https`.
  Chrome sends the audio to its online speech service to turn it into text. BidByVoice itself never
  stores or sends audio; it keeps only the recognised text, in this browser.
- Replies are spoken with the browser's voices. If there is no voice for the chosen language, the reply
  is shown as text.
- All changes stay in this browser (localStorage). **Reset demo** in the top bar starts again.

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm build
```

## Layout

| Path | What |
|---|---|
| `src/app/` | Homepage and the Talk, Tenders and Activity screens |
| `src/components/` | Shell, mic button, tender rows and panel, homepage parts |
| `src/domain/` | Types, sample data, scoring and bands, filters, formatting |
| `src/language/` | Normalising speech, Indian amounts, phrase tables, understanding, reply wording |
| `src/conversation/` | The dialogue: briefing, lists, why, details, filters, "which one?" |
| `src/speech/` | Browser speech in and out, and the mic states |
| `src/state/` | The demo state kept in the browser |
| `.ai/specs/` | The build plan |
