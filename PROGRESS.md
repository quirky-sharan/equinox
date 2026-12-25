# Progress

Updated 25 December 2026. **Online on Vercel.** New versions go live when they reach the `main` branch.

| Part | Status |
| --- | --- |
| Security, sign-in, online-ready database | Done |
| AI interview, summary and medical sources | Done |
| AI call results | Done, tested with a pretend phone service. Needs one real call |
| Terms, privacy, consent, data controls | Done. Needs a lawyer's review |
| New design with 3D doctor, light and dark, phone and computer | Done. Needs a look on a real phone |
| Going online | Done: website, API and database |
| Cookie notice and policy, footer, profile reminder, backup AI models | Done. Cloudflare backup starts when its key is added |
| Longer, unforced chat; try-again buttons; voice fix; calmer, more accurate results | Done 25 December. Not yet online |
| Backup AI: 5 Cloudflare models and OpenRouter free models | Done. Keys must be added in Vercel |
| Medical knowledge: 31 question guides, 34 WHO fact sheets, test bench of 53 patient stories | Done |
| Diet and lifestyle: 31 conditions with foods to avoid (by level of harm) and to eat, named for 8 world regions, myths, daily routine, exercise, sleep and precautions, from WHO, NHS, NIH and ICMR-NIN. Shown with results, and as its own page. AI writes one for anything else | Done 25 December. Not yet online |
| Results in four tabs (possible causes, what to do, food and habits, doctor's notes) that slide in, stay put on refresh, and still print the doctor's page | Done 25 December. Not yet online |
| "Can I eat this?": any food or drink, rated from avoid to good for you. Reviewed plans answer first, with no AI cost; AI answers the rest. Allergies and high-potassium foods are checked in code | Done 25 December. Not yet online |
| Already diagnosed: add your medicines to see common side effects and what eases each, food and drink to watch, when to call a doctor, plus what to eat. Never gives doses or tells anyone to stop a medicine | Done 25 December. Not yet online |
| Phones: a menu on public pages, a More tab in the app (diet, medicines, trends, sign out), smaller headings, roomier chat that makes way for the keyboard, "How it works" readable, bottom sheets instead of pop-ups; GSAP scroll animations and Framer Motion page and list transitions | Done 25 December. Not yet online. Checked in a phone-sized browser, not yet on a real phone |

## What was wrong, and what changed

| Before | Now |
| --- | --- |
| Call screen stopped before the result arrived and saved nothing | Result is always saved and announced on any page |
| Vapi key written in public code | Keys only in settings. **You still need to cancel the old key** |
| A built-in demo token skipped sign-in; anyone could place calls | Verified sign-in everywhere; only approved people and numbers |
| AI models had been switched off by their provider | Three current models with automatic fallback |
| 13 conditions, and an empty search database | 986 medical topics with source links |
| "I feel like I'm dying" with chest pain opened the suicide page | Emergencies and crisis are told apart |
| A severe result phoned a made-up doctor by itself | Nothing is called without a clear yes |
| Invented doctors, reviews and statistics | Removed |
| Data in a file on one computer | Postgres, ready for Neon |
| No terms, and privacy text that contradicted the app | Separate consents, recorded with version and date |

Removed on purpose: demo critical page, feedback analytics page, four-theme picker, separate voice server.

## Left for later

- Team photos: tell Claude which one is Sharan and which is Devatman. Devatman's links are blank.
- Menus in other languages (the conversation already works in many).
