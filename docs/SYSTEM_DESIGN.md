# System design

```mermaid
flowchart LR
  P[Person's browser] -->|pages, 3D doctor| V[Vercel: static site]
  P -->|sign in| F[Firebase Auth]
  P -->|/api + ID token| A[Vercel: FastAPI function]
  A --> R{Safety rules}
  R -->|emergency or crisis| P
  R -->|otherwise| E[Interview and summary]
  E --> K[(MedlinePlus topics, in the app)]
  E --> G[Groq models]
  E -.->|if Groq is busy| CF[Cloudflare models]
  A --> D[(Neon Postgres)]
  A --> M[Geoapify]
  A --> C[Vapi: AI booking calls]
  C -->|signed webhook| A
```

## Why it is built this way

| Choice | Reason |
| --- | --- |
| Website and API together on Vercel | Same address, so no cross-site rules to get wrong, and starts in seconds. Free Render sleeps and takes about a minute. |
| Neon Postgres | Free, does not expire, and its pooled address suits short-lived functions. |
| Firebase for sign-in | We never store passwords. The API checks the signature of every token itself. |
| Topics file with keyword search (BM25) | Replaces a vector database and a 400 MB model. Loads in under half a second, needs no server. The interview turns any language into English medical terms first, which is what makes simple search work. |
| A chain of free AI models from four companies | Groq, Cloudflare, Vercel AI Gateway and OpenRouter. Quick questions go to small, cheap models and summaries to the strongest, so the free quotas last longer. A busy, slow or broken model is skipped and rested for a while, and the whole chain gives up before the server's time limit so nobody waits on a dead page. |
| No Google Gemini or similar free tiers | Their free plans may use what people type to train models. Cloudflare states that it does not. |

## One answer, step by step

1. The API checks the token, the accepted terms, the bot check (when a check starts), the rate limit, and that the check belongs to this person.
2. Safety rules run. A crisis message ends the chat at once and is neither stored nor sent to AI. An emergency is saved and
   shown even if the AI is down.
3. The model returns structured data: next question, quick replies, English search terms.
4. Saved with a sequence number, so a double tap or retry can't create two answers.

For the summary, search terms find topics, the model writes only from those and the conversation, and the server then drops
unknown citations and raises the urgency if a warning sign was seen. The AI can raise urgency; it can never lower ours.
The doctor's page prints the real conversation, because models invent "no fever, no bleeding" that nobody said.

## A complete report for the doctor

While writing the summary the model says which basics (onset, place, severity, what was tried and so on) the conversation covered,
and words a question for each gap. `backend/ai/report.py` has the final say: a basic that was neither covered nor asked gets a
standard question. The page can be printed only when these and the health profile are answered. Late answers go through the same
emergency and crisis rules as the chat. In an emergency nothing is asked: the page prints as it is.

## The right doctor, tests and family

The model picks a kind of doctor and up to four lab tests, but only from fixed lists (`specialties.py`, `tests.json`); anything else
is dropped. Booking links are ordinary public websites. Family connections need a one-time code *and* the invited, confirmed email
address. Each side decides what it shares, everything is read-only, and single checks can be hidden.

## Booking calls always report back

The appointment is saved **before** dialling. The result arrives by webhook, and also whenever anyone looks at the
appointment, because the API then asks Vapi directly. Transcripts come a little after the call ends, so there is a
"processing" state. It counts as booked only with both a date and a time. After 15 minutes a lost call says so.

## Data

`users` → `consents`, `assessments` → `messages`, `appointments`, `visits`, `reminders` → `doses`, `lab_tests`, `family_links`. Deleting a user deletes everything below it.
`rate_limits` holds short-lived counters. Alembic applies database changes at start-up behind a lock.

## Security

| Risk | What stops it |
| --- | --- |
| Forged or old sign-ins | RS256 signature, audience, issuer and expiry checked every time; email must be verified |
| Reading someone else's data | Every query includes the person's own id; family views go through an accepted connection and its switches; tested |
| Signing up with someone else's email | Allowed in, because confirmation emails often land in spam, but nothing trusts the address until it is confirmed: family connections and AI calls refuse it |
| A stolen password | Optional second step with an authenticator app (`backend/twostep.py`): checked on every request by the server, codes work once, 8 tries per 15 minutes, recovery codes and trusted browsers stored only as hashes. The app's own key has to be readable by the server |
| Text messages running up a bill | Phone sign-in is hidden unless `PHONE_SIGN_IN` is on, and Firebase's region policy decides which countries can get a text |
| The shared demo login | Made-up data, refilled daily (`backend/demo.py`); it can't be deleted, connected to anyone or used for training |
| Bots using up the AI | Cloudflare Turnstile every 12 hours, throwaway email addresses refused, a cap on new accounts per network |
| SQL injection | All values are bound parameters; no SQL is built from input |
| Script injection | React escapes output; strict Content-Security-Policy |
| Prompt injection | Chat goes in as data, output must match a schema, and safety and citations are decided in code |
| Abuse and cost | Limits per person kept in the database, so one person can never use up everyone's day; a quick brake per network; 64 KB request limit |
| Calls to strangers | Numbers come only from the server's list, and only approved emails can call |
| Fake webhooks | Secret header compared in constant time |
| Leaked keys | Server keys never reach the browser; `.env` files are ignored by git |
| Unsafe setup | Production refuses to start with SQLite, the test sign-in, or no Firebase project |
| Clickjacking, sniffing, downgrade | `frame-ancestors 'none'`, `nosniff`, HSTS, no caching of API replies |

## Limits to know about

- The free AI quotas carry roughly 80 to 100 checks a day. A Vercel AI Gateway key may add about 50 more, if its free credit covers these models. Each person gets 3 (`ASSESSMENTS_PER_USER_PER_DAY`).
- Warning-sign rules are strongest in English, with common Hindi and Spanish phrases. Other languages rely on the AI.
- Medical quality has been checked with invented patients, not by a clinician.

## Improving Pulse with real use

`python -m backend.scripts.export_training out.jsonl` writes finished checks from people who allow it, without names, emails or
ids. Read them, find weak answers, and fix prompts or rules first. Fine-tuning is only worth it with thousands of reviewed examples.

Refresh the medical topics with `python -m backend.scripts.build_knowledge <MedlinePlus XML>`.
When legal text changes, update both `frontend/src/legal/content.js` and `LEGAL_VERSION` in `backend/legal.py`.
