# Go live on WhatsApp — joshi's steps, in order

**What this does:** a staffer (for the demo: you) texts a WhatsApp number,
and the Nonprofit Answer Board replies with its 3 messages — the policy
text, the workflow button card, and the next-steps list. Tapping a button
gets the card back, re-rendered with your choice saved. No AI call is made
in this version — the answer is the built-in sample board (invented sample
org, labelled invented). That is deliberate: it proves the whole pipe
before any model cost or extra key is involved.

**The code is done and tested** (webhook route, handshake, dry-run sends —
see the bottom of this file). Everything below needs *your* accounts, which
is why Muse stopped here. Do the steps in order, on your Mac, in a
browser. Nothing here costs money: Meta's test number is free.

**Time needed:** about 30–45 minutes, most of it clicking in two consoles.

---

## ⚠️ One thing before Step 5 — the code has to reach GitHub first

This WhatsApp code lives in the sandbox copy
(`~/workspace/openui-nonprofit/whatsapp-proof/`). The GitHub repo
**papajo/nonprofit-answer-board does NOT have it yet** — the repo still
holds the earlier web-only version, and Vercel can only deploy what is in
a repo.

**So before Step 5, tell Muse: "push the WhatsApp code to the repo."**
Muse will push this copy's files up (the webhook route, the WhatsApp
library file, `.env.example`, these docs). Deploying *before* that push
would put the old web app online with no `/api/whatsapp` route, and the
Meta webhook step would fail. (Alternative if you'd rather: Muse prepares
a separate repo for this copy and you create it the usual way — you
create, Muse pushes.)

---

## Step 1 — Create the Meta app

1. Go to **developers.facebook.com** and sign in with your Facebook login.
   (If it asks you to register as a developer, accept — it's free.)
2. Top right: **My Apps** → **Create App**.
3. When it asks what you want to do, pick **Other** (if shown), then for
   the app type choose **Business**. Name it something plain, e.g.
   `Nonprofit Answer Board`. Your email is fine as the contact.
4. Click through to create it. You'll land on a page offering products to
   add.

## Step 2 — Add WhatsApp and collect 3 values

1. On the app's page, find **WhatsApp** in the product list and click
   **Set up**. (If asked to link or create a WhatsApp Business account,
   create one — free, just a name.)
2. In the left sidebar: **WhatsApp → API Setup**. This page is the whole
   prize. It shows:
   - a **test number** (a phone number Meta lends you, looks like
     +1 555-xxx-xxxx) — people will text *this* number;
   - **Phone number ID** — a long number under the test number;
   - **Temporary access token** — a very long string behind a Copy button.
3. Keep this tab open. You'll copy these values in Step 6.

> The temporary token lasts **about 24 hours**. That is fine for the demo:
> if it expires, come back to this page and copy a fresh one, then update
> it in Vercel (Step 6) and redeploy. The permanent version is a
> "system user" token — worth doing later, not needed to prove this works.

## Step 3 — Register your own phone as a test recipient

Still on **WhatsApp → API Setup**:

1. Find **"Step 2: Send and receive messages"** / the recipient list
   ("To" field, **Manage phone number list**).
2. Add **your own mobile number** (the one with WhatsApp on it), in
   international format, e.g. `+1` then your 10 digits.
3. WhatsApp sends that phone a confirmation code — type it in to confirm.

> The test number can only message **up to 5 registered numbers**. That's
> a Meta limit on test numbers, not a bug. Enough for you + a few demo
> phones.

## Step 4 — Pick your verify token (a password you invent)

Make up one word/phrase now, e.g. `sunshine-board-2026`. It is **not** from
Meta — you invent it, put it in Vercel (Step 6), and type the *same* word
into Meta in Step 7. That match is how Meta proves the webhook is yours.
Write it down for the next 30 minutes.

## Step 5 — Deploy to Vercel

(Only after the ⚠️ push at the top is done.)

1. Go to **vercel.com**, sign in with GitHub.
2. **Add New → Project** → find **papajo/nonprofit-answer-board** →
   **Import**.
3. Before clicking Deploy, open **Environment Variables** and add the
   four from Step 6 — Vercel lets you add them right on this screen.
   (If you miss it, you can add them after: Project → Settings →
   Environment Variables, then Deployments → ⋯ → Redeploy.)
4. Click **Deploy** and wait for the success screen. Your app's address
   will look like `https://nonprofit-answer-board-xxxx.vercel.app`.
   Write it down — Step 7 needs it. (Keep the part before `.vercel.app`
   from *your* success screen; don't copy anyone else's.)

## Step 6 — The four values, and exactly where each goes

All of these go into **Vercel → your project → Settings → Environment
Variables** (names must match exactly — these are the names in
`.env.example`):

| Name in Vercel | Value | Where it comes from |
| --- | --- | --- |
| `WHATSAPP_VERIFY_TOKEN` | the word you invented in Step 4 | your head / your note |
| `WHATSAPP_ACCESS_TOKEN` | the temporary access token | Meta console, Step 2 |
| `WHATSAPP_PHONE_NUMBER_ID` | the Phone number ID (**not** the phone number) | Meta console, Step 2 |
| `WHATSAPP_APP_SECRET` | the Meta App Secret (click Show) | Meta console: App settings → Basic. **Required in production** — without it the webhook answers 500; with it, unsigned POSTs get 401 |
| `WHATSAPP_GRAPH_API_VERSION` | optional, e.g. `v23.0` | blank uses the built-in default |
| `THESYS_API_KEY` | your OpenUI key | only needed for the web chat page, not for WhatsApp v1 — you can leave this one for later if you haven't claimed the key yet |

After adding or changing any of these: **Deployments → ⋯ on the newest
deployment → Redeploy**, or the running app won't see them.

> Never paste these values into chat, email, or the GitHub repo. Vercel's
> env screen and Meta's console are the only two places they belong.

## Step 7 — Point Meta at your app (the webhook)

1. Back in the Meta console: **WhatsApp → Configuration**.
2. Next to **Webhook**, click **Edit**.
3. **Callback URL:**
   `https://<your-app-from-step-5>.vercel.app/api/whatsapp`
4. **Verify token:** the word you invented in Step 4. Click
   **Verify and save**. (This is the handshake the code was tested for —
   if it fails, the usual causes are: env vars not saved/redeployed in
   Step 6, or a typo in the URL — it must end in `/api/whatsapp`.)
5. Still on Configuration, under **Webhook fields**, click
   **Manage** / **Subscribe** and tick **`messages`**, then save.
   Without this tick, Meta never tells your app about incoming texts.

## Step 8 — Text it

1. On your phone, open WhatsApp and send a message to the **test number**
   from Step 2. Any words will do — try `What should our AI policy say?`
2. You should get **3 messages back**: the policy text (Encouraged /
   Ask first / Off-limits), the **Pick a starter workflow** button card,
   and the **Next steps** list.
3. Tap **Grant draft**. You should get a short confirmation plus the
   button and list cards again — that's the tap being handled with no
   AI call.

If nothing comes back: check Vercel → your project → **Logs** while you
text again — the webhook calls show there, and Muse can read a screenshot
of them and tell you which step is off.

---

## What was verified locally (Dec 11, in the sandbox)

- `npm run typecheck` — pass. `npm run build` — pass; `/api/whatsapp` is
  in the production route list. (The build needs a placeholder
  `THESYS_API_KEY` in the shell because the pre-existing web chat route
  requires one — nothing is written to any file.)
- Production server + curl, with a test verify token:
  - `GET /api/whatsapp` with the right token → **200, challenge echoed
    back word-for-word**; with a wrong token → **403**.
  - `POST /api/whatsapp` with a realistic Meta webhook body (fake text
    message from `15559990000`, fixture:
    `scripts/sample-webhook-text.json`) in **dry-run mode** (no WhatsApp
    env vars set) → 200, and the dry-run log
    (`whatsapp-dry-run-log.jsonl`) shows exactly **3 payloads addressed
    to 15559990000**: text, interactive button card, interactive list —
    byte-for-byte the same payloads the original proof produced.
  - `POST` with a simulated **Grant draft** button tap (fixture:
    `scripts/sample-webhook-tap.json`) → 200, and 3 more payloads to the
    same number: the "You picked…" confirmation + the re-rendered button
    and list cards.

## Known v1 limits (accepted, on purpose)

- **Any** text gets the same sample board — there is no model call yet.
  Wiring the model in (with the WhatsApp system prompt from the proof)
  is v2, and needs `THESYS_API_KEY`.
- Button-tap state is kept **in memory** on the server. If the app
  restarts or Vercel moves the request to a fresh instance, a tap falls
  back to the board's starting state (the cards still come back). A real
  store is a v2 job.
- Temporary access token ≈ 24 h (see Step 2).
