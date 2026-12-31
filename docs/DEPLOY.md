# Putting Pulse online

About 45 minutes, all free. Go in order. Keep a private note open for the values marked **copy**.
Never paste keys or passwords into chat, screenshots or GitHub.

## 1. Cancel the leaked phone key (do this today)

The old code on GitHub contained your Vapi key, and it is still visible in the project's history.

1. Open https://dashboard.vapi.ai and go to **API Keys**.
2. Delete the old private key. Create a new one only if you want AI calls, and **copy** it.
3. Look through **Call Logs** for calls you don't recognise.

## 2. Database: Neon

1. Sign up at https://neon.com with GitHub.
2. Create a project named `pulse`. Region: **AWS Asia Pacific (Singapore)**, the same city as the API.
3. Press **Connect**, keep **Connection pooling** on, and **copy** the address starting with `postgresql://`.

Tables are created by themselves the first time Pulse starts.

## 3. Sign-in: Firebase

Open https://console.firebase.google.com. Your current project is called `ieee-internal-hack`, and people see that name in the
Google sign-in window. **Create a new project named `pulse`** instead (Analytics off), then add a **Web app** in it. If you
keep the old project, delete the old `meowmeow` addresses in Authorized domains and note that Email/Password is off there.

1. **Authentication → Sign-in method**: turn on **Email/Password** and **Google**.
2. **Authentication → Settings → User actions**: turn on **Email enumeration protection**.
3. **Authentication → Settings → Password policy**: minimum length 10.
4. **Project settings → General**: set the public-facing name to `Pulse`, and **copy** the four values under your web app
   (`apiKey`, `authDomain`, `projectId`, `appId`). These four are public by design.

## 4. AI: Groq

1. Open https://console.groq.com/keys. Create a new key called `pulse-production` and **copy** it.
2. In **Settings → Data Controls**, turn on **Zero Data Retention** if your account offers it.

## 5. Places: Geoapify

The old website exposed its key to visitors. At https://myprojects.geoapify.com create a new key, **copy** it, delete the old one.

## 6. Send the code to GitHub

The new version is on the branch `pulse-v1`, only on your computer. Tell Claude "push it", or run:

```powershell
git push -u origin pulse-v1
```

Then open a pull request on GitHub and merge it into `main`.

## 7. Website and API: Vercel

1. At https://vercel.com press **Add New → Project** and import `quirky-sharan/equinox`. Name it, for example, `pulse-health`:
   the name becomes your address.
2. Leave **Root Directory** as `./`. The build settings come from `vercel.json`, so change nothing there.
3. Under **Environment Variables**, add these for **Production** only:

| Name | Value |
| --- | --- |
| `DATABASE_URL` | Neon address from step 2 |
| `FIREBASE_PROJECT_ID` | `projectId` from step 3 |
| `GROQ_API_KEY` | from step 4 |
| `GEOAPIFY_API_KEY` | from step 5 |
| `PUBLIC_URL` | `https://pulse-health.vercel.app` (your real address) |
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_APP_ID` | `appId` |

4. Press **Deploy**.
5. In Firebase, **Authentication → Settings → Authorized domains**, add your address without `https://`.

## 8. Check it works

1. `https://YOUR-ADDRESS/api/health` shows `{"status":"ok"}`. If not, open Vercel → your project → **Logs**.
2. Create an account with email and complete a check. No confirmation is needed.
3. Sign in with Google in a private window.
4. Try the care finder on your phone.
5. Delete a test account from the profile page.

## 9. AI booking calls (optional, last)

Only for clinics that agreed, or your own phone for a test. A Twilio **trial** can only call numbers you verified with Twilio.

| Name | Value |
| --- | --- |
| `VAPI_API_KEY` | new key from step 1 |
| `VAPI_PHONE_NUMBER_ID` | Vapi → Phone Numbers |
| `VAPI_WEBHOOK_SECRET` | a long random text you make up |
| `AI_CALL_USERS` | emails allowed to call, separated by commas |
| `AI_CALL_CLINICS` | `[{"id":"test","name":"Test Clinic","phone":"+91XXXXXXXXXX","specialty":"General physician"}]` |

Press **Redeploy** after changing any setting.

## 10. Backup AI: Cloudflare (optional, free, recommended)

If all three Groq models are busy, Pulse moves on to five Cloudflare models, then to OpenRouter's free models. Cloudflare says it does not train on what is sent; OpenRouter is told to use only providers that neither keep nor train on it.

1. Create a free account at https://dash.cloudflare.com. No card is needed.
2. In the menu open **AI → Workers AI**, then **Use REST API**.
3. Press **Create a Workers AI API Token**, keep the suggested permissions, create it, and **copy** the token.
4. On the same page, **copy** the **Account ID**.
5. In Vercel → **Settings → Environment Variables**, add `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`, then **Redeploy**.
6. For OpenRouter: create a free account at https://openrouter.ai, open **Keys**, create a key, and add it in Vercel as `OPENROUTER_API_KEY`. No credit is needed: Pulse only uses free models.

## 11. The bot check (recommended) and more free AI (optional)

Step by step in [YOUR-TODO.md](YOUR-TODO.md). The names are `AI_GATEWAY_API_KEY`, `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`.

## If something goes wrong

| You see | Do this |
| --- | --- |
| "Sign-in isn't set up for this web address yet" | Step 7.5 |
| "This way of signing in isn't switched on yet" | Step 3.1 |
| Every `/api` address fails | Vercel → Logs. "Unsafe production configuration" names the missing setting |
| "Pulse is very busy" | The free AI quota for now is used up; it refills through the day |
| The new version is broken | Vercel → Deployments → the last good one → **Promote** |

## Before you tell the world

- **Get a lawyer to read the terms**, especially for the EU, UK and US. Some regulators may treat a symptom checker as a medical
  device, and no terms can remove that. If unsure, start with India and a small group.
- **Ask a doctor** to try 20 to 30 made-up cases and note anything unsafe.
- Vercel's free plan is for **non-commercial** use. Charging money or showing ads needs a paid plan.
