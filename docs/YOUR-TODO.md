# What you need to do

About 25 minutes, all free. Go in order.
**Never paste a key into chat, a screenshot or GitHub.** Keys go straight into Vercel.

Your Pulse address: `pulse-health-six-theta.vercel.app`

---

## 1. Make sure the leaked phone key is dead (3 minutes)

A Vapi key is still visible in the old history on GitHub. Deleting it from the history doesn't help, because it may already be
copied. What matters is that the key no longer works. My notes say you cancelled it on 23 December: check once more.

1. Open https://dashboard.vapi.ai and sign in.
2. Open **API Keys** in the menu.
3. If you see a **private** key made before 23 December 2026, delete it.
4. Open **Call Logs**. Look for calls you did not make.

Done when: no private key from before 23 December is left.

---

## 2. Take the old "Meowmeow" website down (4 minutes)

https://meowmeow-delta.vercel.app still opens. It is the old version, without the new safety rules.

1. Open https://vercel.com/dashboard.
2. Click the **old** project. Check that its address is `meowmeow-delta.vercel.app`. **Do not touch the Pulse project.**
3. Open **Settings**, scroll to the very bottom, press **Delete Project**, and type what it asks for.
4. If you can't find it, it was made with another login (GitHub, Google or email) or by a teammate. Try those.

The old servers on Render:

1. Open https://dashboard.render.com.
2. If `pulse-backend` or `pulse-ml` is there, open it, then **Settings**, then **Delete Web Service** at the bottom.

Done when: the old address shows a "not found" page.

---

## 3. Get the "are you a person?" check (6 minutes)

This stops bots from using up the free AI. It is Cloudflare Turnstile. Until you add **both** keys, the check is simply off.

1. Open https://dash.cloudflare.com and sign in with the account you already use for the backup AI.
2. In the menu, open **Turnstile**, then press **Add widget**.
3. Fill in:
   - **Widget name**: `Pulse`
   - **Hostname**: `pulse-health-six-theta.vercel.app` (no `https://`, nothing after `.app`)
   - **Region**, if it asks: **Rest of World**
   - **Widget mode**: **Managed**
   - **Pre-clearance**: No
4. Press **Create**. You now see two values: a **Site Key** and a **Secret Key**. Keep this page open for step 4.

---

## 4. Put the keys into Vercel (6 minutes)

1. Open https://vercel.com/dashboard, click the **Pulse** project, then **Settings**, then **Environment Variables**.
2. Add these two, for **Production**. Copy the names exactly:

| Name | Value |
| --- | --- |
| `TURNSTILE_SITE_KEY` | the Site Key from step 3 |
| `TURNSTILE_SECRET_KEY` | the Secret Key from step 3 |

3. Look in the same list for the three backup AI keys below. **If one is missing**, copy its value from the file
   `backend/.env` on your computer. Without them, Pulse has only Groq and runs out much sooner.

| Name | What it is |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | backup AI |
| `CLOUDFLARE_API_TOKEN` | backup AI |
| `OPENROUTER_API_KEY` | last backup AI |

New keys start working only with the next deployment, so **redeploy** after adding them: Pulse project, **Deployments**, the three dots next to the
top one, **Redeploy**.

---

## 5. Optional: one more free AI source (4 minutes)

Vercel's AI Gateway gives $5 of free credit a month, which could mean about 50 more checks a day. I could not confirm two things:
whether it asks for a card, and whether the free credit covers the models Pulse uses. So try it, with one rule:
**if it asks for a card or asks you to buy credits, stop and skip this step.** Pulse works without it.

1. Open https://vercel.com/dashboard and click **AI Gateway**.
2. Open **API Keys**, press **Create key**, name it `pulse`, and copy the key. It is shown only once.
3. In the Pulse project, add it under **Environment Variables**, for **Production**, as `AI_GATEWAY_API_KEY`.

If Vercel refuses a model, Pulse moves on to the next AI by itself. Tell Claude when the key is in, so it can check that it helps.

---

## 6. The demo login (done)

You made it in Firebase with the address `sample@gmail.com`. Everyone shares it: 10 checks a day in total, and what people type
is wiped once a day. Send people the sign-in page, the email and your password, and ask them not to enter real details.

**Worth changing one day:** `sample@gmail.com` is a real kind of address that a stranger may own. They could press "Forgot
password" and take the demo over (they would only see made-up data). To avoid it, add a user in Firebase with an address you own,
then add `DEMO_EMAIL` with that address in Vercel's environment variables and redeploy.

---

## 7. Sign-in with a phone number (your decision: it is not fully free)

It is built, but hidden, because Firebase refuses to send the texts today. To switch it on:

1. Firebase only texts real numbers on its paid **Blaze** plan, which needs a card. The first 10 texts a day are free, then a
   text to India costs about 7 US cents, and one to the USA about 1 cent. **If you want everything free, stop here:** email,
   Google and two-step sign-in cost nothing.
2. In https://console.firebase.google.com, open the **pulse** project and upgrade to **Blaze**. Set a small budget alert.
3. Open **Authentication**, then **Settings**, then **SMS region policy**. Choose **Allow** and tick **only India**.
   Fewer countries means less risk of someone running up your bill.
4. In Vercel, open the Pulse project, **Settings**, **Environment Variables**, and add `PHONE_SIGN_IN` with the value `true`.
5. **Deployments**, the three dots next to the top one, **Redeploy**. "Continue with phone" now shows on the sign-in page.
   Try it with your own number.

---

## 8. Optional: stop confirmation and password emails landing in spam (5 minutes, free)

Firebase sends them from a shared address that spam filters distrust. They arrive better from your own Gmail. I could not confirm
that Firebase allows this on the free plan: **if it asks you to upgrade, stop.**

1. Use a Gmail account made for Pulse, not your personal one: people will see the address.
2. Turn on 2-Step Verification for it at https://myaccount.google.com/security.
3. Open https://myaccount.google.com/apppasswords, name it `Pulse`, and copy the 16-letter password. Paste it only into Firebase.
4. In Firebase, open **Authentication**, **Templates**, **SMTP settings**, and switch on **Enable**.
5. Sender address and username: that Gmail address. Host: `smtp.gmail.com`. Port: `465`. Security: `SSL`. Password: the 16 letters.
6. Save. In Pulse, press **Forgot password?** with your own address and see where the email lands.

---

## 9. Check that it works (5 minutes)

1. https://pulse-health-six-theta.vercel.app/api/health shows `{"status":"ok"}`.
2. Sign in and start a check. "One quick check" from Cloudflare appears once, then the chat opens.
   It asks again after 12 hours at the earliest.
3. Finish a check, open **Doctor's report**, answer what is missing, and press **Download PDF**.
4. Open **Profile**, turn on **Two-step sign-in** with an authenticator app, and keep the recovery codes. Sign out and in again.
5. Open **Reminders**, add one for 5 minutes from now, press **Add to my calendar**, and see if your phone rings.
6. Open **Family**. If you signed up with a password, it asks you to confirm your email once (look in spam). Then invite a second
   email address of yours, and enter the code in a private window.

**If the check in point 2 shows an error:** the hostname in step 3 is probably misspelled. Fix it in Cloudflare under
**Turnstile → Pulse → Settings**. To switch the check off in a hurry, delete `TURNSTILE_SECRET_KEY` in Vercel and redeploy.
