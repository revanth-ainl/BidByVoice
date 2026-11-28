# Demo video script (3 minutes, by voice)

For the Round 2 submission: a YouTube video (public or unlisted), **3 minutes or less**, showing the product
working by voice. Record the screen and the room sound together, so the judges hear your voice and the
spoken replies.

A silent draft of the same flow can be made from the running app with
`BASE_URL=http://localhost:3000 node scripts/record-demo.mjs` (written to `docs/demo/walkthrough.webm`,
not committed). Use it to check timing and framing; the submitted video should use a real voice.

## Before recording

- Chrome or Edge, on `http://localhost:3000` (or the live link), microphone allowed.
- **Reset demo** in the top bar, so the sample data starts fresh.
- Language: हिंदी + English. Close other tabs, turn notifications off, volume at about 70%.
- A quiet room. For the "on the road" shot, record as a passenger or while parked: never while driving.

## Scenes

| Time      | On screen                                             | You say                                                                                                                               | What the judges should notice                                            |
| --------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 0:00–0:15 | Homepage                                              | (voice-over) "Small firms win government tenders, but the person who decides is on the road. BidByVoice lets them do it by speaking." | The problem and the promise                                              |
| 0:15–0:25 | Press **Start without login**; Talk opens             | (voice-over) "No login. One mic."                                                                                                     | No setup                                                                 |
| 0:25–0:40 | Turn **Hands-free** on, tap the mic once              | "Aaj ka bid haal batao."                                                                                                              | Spoken briefing: new matches, the one closing soonest, approvals waiting |
| 0:40–0:55 | Hands-free listens again by itself                    | "Pehle wale ke baare mein batao."                                                                                                     | Value and EMD in lakh, the last date with days left                      |
| 0:55–1:15 |                                                       | "Kya hum eligible hain?"                                                                                                              | Names the experience gap and how to close it                             |
| 1:15–1:40 | Read-back card appears                                | "Is mein Go karo, margin achha hai." → "Haan."                                                                                        | Read back first; saved only after "haan"                                 |
| 1:40–1:55 |                                                       | "Mere paas kya pending hai?" → "Pehla approve karo." → "Haan."                                                                        | Approvals by voice                                                       |
| 1:55–2:10 |                                                       | "Haar gaye, doosre number par aaye." (it asks which) "Pehla." → "Haan."                                                               | It asks instead of guessing                                              |
| 2:10–2:25 | Switch the language to తెలుగు                          | "ఈ రోజు బిడ్ సమాచారం చెప్పు."                                                                                                                | Telugu                                                                   |
| 2:25–2:40 | Open **Tenders** → Our tenders, then **Activity log** | (voice-over) "Every change is on screen and in the log, with what was heard."                                                         | Screens follow the voice                                                 |
| 2:40–2:55 | Back on Talk                                          | "Ruko."                                                                                                                               | Hands-free stops                                                         |
| 2:55–3:00 | Homepage                                              | (voice-over) "BidByVoice. Find government tenders by speaking."                                                                       | Close                                                                    |

## If something goes wrong while recording

- Nothing heard: say it again closer to the mic; after two misses it offers buttons.
- A wrong change read back: say "nahi", nothing is saved.
- Start again any time with **Reset demo**.

## Optional: a paid voice (only with a key)

The video works with no key: the browser listens and speaks. With a key, one extra shot shows the difference:

- **Settings → Voice**, paste a Sarvam AI key, press **Test speaking** ("Working"). Back on Talk, switch to
  తెలుగు and say "ఈ రోజు బిడ్ సమాచారం చెప్పు.": the reply is spoken in a Telugu voice, which most browsers
  don't have. (Voice-over: "Free by default; a paid Indian-language voice when you want one.")
- With an OpenAI or Google Gemini key, turn on **Live conversation** for one natural back-and-forth; a change
  is still saved only after "haan".
