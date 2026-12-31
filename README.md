# Pulse

Pulse helps adults talk through how they feel. It asks one careful question at a time in the person's own language, explains
what the symptoms could relate to with links to medical sources, and prepares a page to take to a real doctor.

**Pulse is not a doctor, does not diagnose, and is not for emergencies.**

## What it does

- **Symptom check** with a 3D doctor that listens, thinks and reacts. Type or speak, in most major languages.
- **Safety first.** Fixed rules look for emergencies and crisis on the server before any AI is asked, and show local numbers.
- **Sources.** Suggestions draw on 986 MedlinePlus health topics, and invented citations are removed.
- **A page for your doctor**, with questions and answers word for word, to download as a PDF or print. It asks for anything still missing first.
- **The right doctor**: which kind fits, real ones nearby with one-tap calling, and sites to book on.
- **Lab tests** doctors often order, how to prepare and where to book, with a place for results.
- **Medicine reminders** you set yourself, ringing from your phone's calendar.
- **Family**: connect with people you trust and look out for each other. Each side decides what it shares.
- **AI booking calls** for approved people and clinics, with the result always reported back.
- **Privacy controls**: separate consents, training on or off, full download, full deletion.

## Built with

React, Vite, three.js, GSAP and Framer Motion · FastAPI, SQLAlchemy and Postgres (Neon) · Firebase sign-in ·
Groq language models · Geoapify and OpenStreetMap · Vapi · hosted on Vercel.

How it fits together: [docs/SYSTEM_DESIGN.md](docs/SYSTEM_DESIGN.md). Putting it online: [docs/DEPLOY.md](docs/DEPLOY.md).

## Run it on your computer

Needs Python 3.12 and Node 22 or newer.

```powershell
py -3.12 -m venv .venv
.venv\Scripts\pip install -r requirements-dev.txt
npm install --prefix frontend
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env
```

Fill in both `.env` files, then run `start.bat` and open http://localhost:5173.

## Tests

```powershell
.venv\Scripts\python -m pytest
npm test --prefix frontend
npm run lint --prefix frontend
```

## Team

[Sharan Soni](https://github.com/quirky-sharan) and Devatman Pal.

Health topics: MedlinePlus, National Library of Medicine, which does not endorse this project.
Map data: © OpenStreetMap contributors.
