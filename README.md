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
3. Tap the mic, or press the space bar, and say **"Aaj ka bid haal batao"**.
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
| Languages                   | Hindi + English (Devanagari or Latin letters), Telugu, English; amounts in lakh and crore                               |
| Screens                     | Homepage, Talk, Tenders (tabs, details panel), Activity log; light and dark                                             |

## Qualify, decide and track (Modules 2 and 3)

|               |                                                                                                                              |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Eligibility   | "Kya hum eligible hain?": turnover, similar work, OEM letter, ISO, local office, EMD exemption; each gap with what closes it |
| Go / No-Go    | "Is mein Go karo, margin achha hai"; a decision needs a reason and asks "kis wajah se?" if none is given                     |
| Never submits | "Submit kar do" is answered: you submit on the portal; it records what you did                                               |
| Approvals     | "Mere paas kya pending hai?", "Pehla approve karo", "Reject karo"                                                            |
| Results       | "TGTS wala tender submit ho gaya", "GHMC wala mil gaya, 42 lakh", "Haar gaye, doosre number par aaye"                        |
| Status        | "Kaun se bid chal rahe hain?", "Is hafte kaun si deadline hai?", "Kaun se EMD wapas aane hain?"                              |
| Bid platform  | Sample data in this build; the top bar says "Bid platform not connected"                                                     |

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
pnpm test
pnpm build
```

Test results (28 Nov 2026): **144 tests pass** in 5 files: Indian amounts in three languages and two
scripts; spoken amounts and dates; every sample sentence in Hindi, Telugu and English; tender
references; scoring, bands and eligibility; and both core flows end to end (Module 1, and briefing →
details → eligibility → Go with a reason → saved after "haan"), with approvals, results and status.

## Layout

| Path                | What                                                                            |
| ------------------- | ------------------------------------------------------------------------------- |
| `src/app/`          | Homepage and the Talk, Tenders and Activity screens                             |
| `src/components/`   | Shell, mic button, tender rows and panel, homepage parts                        |
| `src/domain/`       | Types, sample data, scoring and bands, filters, formatting                      |
| `src/language/`     | Normalising speech, Indian amounts, phrase tables, understanding, reply wording |
| `src/conversation/` | The dialogue: answers, "which one?", read-back, yes / no, corrections, undo     |
| `src/speech/`       | Browser speech in and out, and the mic states                                   |
| `src/state/`        | The demo state kept in the browser                                              |
| `src/data/`         | The bid platform slot (sample data in this build)                               |
| `tests/`            | Vitest tests for understanding, wording, scoring, eligibility and the flows     |
| `scripts/`          | `make-icons.py`: favicon and app icons from the logo in `src/brand/logo.json`   |
| `.ai/specs/`        | The build plan                                                                  |
