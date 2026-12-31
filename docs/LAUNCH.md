# Getting Pulse found and used

Goal: Pulse shows up on Google for "Pulse health" or "Pulse symptom checker", and about 500 real people try it.

Site: https://pulse-health-six-theta.vercel.app

---

## 0. Before any launch: capacity (most important)

Each person gets **3 checks a day**. There is no cap for the whole site, so nobody can lock everyone else out. The free AI still has a real limit: about 80 to 100 checks a day with Groq, Cloudflare and OpenRouter. A Vercel AI Gateway key may add about 50 more (not confirmed yet). After 80 checks in a day (`ASSESSMENTS_BUSY_AFTER`), people who already had one wait until tomorrow, and first-time visitors still get theirs. One good Reddit post can bring 200 people in an afternoon.

Before posting anywhere:
1. Do everything in [YOUR-TODO.md](YOUR-TODO.md): the bot check and the backup AI keys matter most.
2. Launch in small steps, one place at a time.
3. Launch on a weekday morning (India time) and watch the first day.

---

## 1. What is already done in the code

- **Pre-rendered pages.** Google, Bing, ChatGPT search and link previews used to get an empty 1 KB page. They now get the full text of the home, help and legal pages.
- **Search titles and descriptions** that name what Pulse is ("free AI symptom checker"), not only the slogan.
- **sitemap.xml**, plus a sitemap line in robots.txt.
- **Structured data** (schema.org WebSite + WebApplication), so Google knows "Pulse" is a free health web app by Sharan Soni and Devatman Pal.
- **Link preview image** (`og.png`), so links shared on WhatsApp, LinkedIn, X and Reddit show a proper card.
- **App icons** for phones and Google results.
- **Real 404s.** Unknown addresses used to return the home page with "OK", which Google counts against a site.
- **IndexNow key** (`/9ce30c9ce1ff36ff8ddef957ca6f9d84.txt`). After deploy, Claude pings Bing, Yandex and others to crawl at once.

---

## 2. Search engines (you do this, about 10 minutes)

### Google Search Console (needs your Google account)
1. Open https://search.google.com/search-console and sign in.
2. Click **Add property** and choose **URL prefix** (not Domain: you don't own vercel.app).
3. Enter `https://pulse-health-six-theta.vercel.app/`.
4. Choose the **HTML tag** method. Google shows something like `<meta name="google-site-verification" content="abc123..." />`.
5. **Send Claude the `content` value.** Claude adds it to the site and deploys, then you click **Verify**.
6. In Search Console, open **Sitemaps** and submit `sitemap.xml`.
7. Open **URL inspection**, paste the home address and click **Request indexing**.

### Bing Webmaster Tools (also feeds DuckDuckGo and ChatGPT search)
1. Open https://www.bing.com/webmasters and sign in with the same Google account.
2. Choose **Import from Google Search Console**. It copies everything, with no second verification.

### What to expect
- It takes days to weeks to appear at all.
- **"pulse" alone will not work.** That word belongs to Pulse Secure, pulse oximeters, Pulse news apps and hundreds of others with years of links. Realistic targets are "Pulse health", "Pulse AI symptom checker", "pulse-health" and the name together with your names. What moves those is **links from other sites**, which is what sections 3 and 4 are for.
- Optional but strong: a real domain (for example `pulsehealth.app` or `getpulse.health`, about ₹800 to ₹1,500 a year). Brand searches rank better on your own domain than on a vercel.app subdomain. Your rules say hosting must be free, so this is your call. If you buy one, Claude moves the canonical links over.

---

## 3. Directories (you create the accounts, then paste)

Creating accounts and passwords has to be you. Once you're signed in, Claude can fill the forms in its browser and show you each one before submitting.

Do the first four first. The rest are quick extras.

| Site | Cost | Why |
|---|---|---|
| **Product Hunt** (producthunt.com) | free | Biggest single launch day. Use your personal account, never ask for upvotes. Schedule it for a weekday. |
| **Peerlist Launchpad** (peerlist.io) | free | Indian builder crowd, weekly launches, friendly to student makers. |
| **AlternativeTo** (alternativeto.net) | free | List Pulse as an alternative to "Ada", "WebMD Symptom Checker", "Symptomate" and "K Health". People search these every day. |
| **SaaSHub** (saashub.com) | free | Same "alternatives" traffic, and the link counts for Google. |
| BetaList (betalist.com) | free (slow queue) | Early adopters. |
| Uneed (uneed.best) | free (long queue) | Daily launches. |
| Fazier (fazier.com), Microlaunch (microlaunch.net) | free | Smaller launch sites, quick dofollow links. |
| FutureTools (futuretools.io) | free, picky | Big AI audience if accepted. |
| There's An AI For That, Toolify, Futurepedia | paid | Skip unless you want to spend. |

Directory terms change, so check each one's current rules before you pay or agree to anything.

### Copy to paste

**Name:** Pulse

**Tagline (60 characters):** Talk through your symptoms, calmly, in your own language

**Short description (about 160 characters):**
Pulse is a free AI symptom checker. Describe how you feel in any language; it asks careful questions, explains what it could be, and prepares a page for your doctor.

**Long description:**
Searching symptoms at 2 a.m. mostly leaves you worried. Pulse works the way a good doctor starts: it listens first.

- Type or speak in your own language, including Hindi typed in English letters. Pulse asks one short question at a time.
- You get a plain summary: how soon to act, what it could be, and a link to the MedlinePlus source behind each suggestion.
- It checks every answer for warning signs and sends you to emergency help when it matters.
- It finds real hospitals, clinics and pharmacies near you, and makes a one-page summary in your own words to take to your doctor.
- Add your medicines, allergies and history once, and every check takes them into account.

Pulse is free, has no ads or trackers, and lets you download or delete everything. It is AI: it does not diagnose, prescribe or replace a doctor, and it is for adults.

Made by Sharan Soni and Devatman Pal.

**Categories:** Health and fitness, AI, Medical, Productivity
**Tags:** symptom checker, AI health assistant, health, telehealth, multilingual, doctor visit prep
**Pricing:** Free
**Images:** `frontend/public/og.png` (1200×630), plus 3 or 4 screenshots: home, a check in progress, a result, find care. Claude can capture these.
**Maker links:** GitHub, LinkedIn (already on the site).

---

## 4. Getting the first 500 people

Directories bring maybe 50 to 150 visits each, once. The rest comes from people who know you, then communities. In order:

1. **Your own circle (aim: 50 to 100).** College groups, family WhatsApp, Instagram story, classmates. Ask for **honest feedback, not a like**. These people also fill in the feedback the app asks for.
2. **LinkedIn post (aim: 100+).** Build stories do well there: why you made it, one thing that went wrong, a screenshot. Tag Devatman.
3. **Reddit (aim: 100 to 300 if one post lands).** r/SideProject, r/alphaandbetausers, r/IndieHackers and r/webdev (Showoff Saturday) allow self-posts. Read each subreddit's rules first, post as yourself, answer every comment, and never claim it diagnoses.
4. **Show HN** on Hacker News (title: "Show HN: Pulse, a multilingual symptom checker that asks before it answers"). Expect hard questions about medical safety; the "five things Pulse will never do" list is your answer.
5. **A build write-up on dev.to or Hashnode**: how the safety checks and the multilingual chat work. It gets search traffic for months, and its link to Pulse helps Google.
6. **The GitHub repo:** set the "About" website to the live link and add topics (`symptom-checker`, `health`, `ai`, `react`, `fastapi`). It's a free, trusted link.

Space these over 2 or 3 weeks rather than one day. Daily capacity (section 0) can then keep up, and each wave learns from the last.

### Ready-to-edit drafts

**WhatsApp / Instagram**
> Made something with Devatman: Pulse, a free AI that helps you talk through symptoms in your own language (Hindi works too) and gives you a page to show your doctor. It's not a doctor and says so. Would love honest feedback: https://pulse-health-six-theta.vercel.app

**LinkedIn**
> Most of us google symptoms at 2 a.m. and end up more scared than before.
>
> Devatman Pal and I built Pulse to do the opposite. It asks one careful question at a time, in whatever language you think in, then explains what it could be, with the medical source, and how soon to see someone. You leave with a one-page summary for a real doctor.
>
> What we were strict about: it never diagnoses, never names a dose, links every suggestion to MedlinePlus, and sends you to emergency help when an answer sounds serious.
>
> It's free, and we're looking for honest feedback, especially on what confused you.
> https://pulse-health-six-theta.vercel.app

**Reddit (r/SideProject)**
> Title: I built a multilingual symptom checker that asks questions before it answers
>
> Body: what it does (3 lines), what it refuses to do, the stack (React, FastAPI, Groq, Postgres), one hard problem you solved, the link, and a direct question: "What would make you trust or distrust a tool like this?"

---

## 5. Knowing whether it works

- **Search Console** shows search clicks and which words found you (from about a week after verifying).
- **Sign-ups** are in your Neon database (the users table). Claude can give you a one-line query to count them by day.
- **Visitor counts:** Vercel Web Analytics is free, cookieless and tracks no one across sites. But the site promises "no trackers", so turning it on needs a line in the privacy policy. Only add it if you want it.
