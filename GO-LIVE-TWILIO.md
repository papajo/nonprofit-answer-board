# Go live on WhatsApp via Twilio Sandbox — joshi's steps, in order

**What this does:** the Plan B demo. Meta's account confirmation is
blocked (code only goes to a lost phone number), so this demos the same
Nonprofit Answer Board through Twilio's WhatsApp Sandbox instead. You
WhatsApp a shared Twilio test number from your real mobile, and the board
replies: the policy text (Encouraged / Ask first / Off-limits), then a
numbered menu. Reply **1**, **2**, or **3** and it confirms your pick and
sends the menu again.

No AI call is made — the answer is the built-in sample board (invented
sample org, labelled invented). No Meta account is needed at any point.

**The code is done and tested** (Twilio webhook route, local production
test passed — see the bottom of this file). Everything below needs *your*
Twilio account, which is why Muse stopped here. Do the steps in order,
on your Mac, in a browser. The Twilio trial is free.

**Time needed:** about 20–30 minutes, once the code is pushed and
deployed (Step 2).

---

## ⚠️ One thing before Step 3 — the code has to reach GitHub + Vercel first

The Twilio route lives in the sandbox copy
(`~/workspace/openui-nonprofit/whatsapp-proof/`). The GitHub repo
**papajo/nonprofit-answer-board does NOT have it yet**, and the Twilio
webhook URL only works on the deployed app.

**So before Step 3, tell Muse: "push the Twilio code to the repo."**
Muse pushes `src/app/api/twilio-whatsapp/route.ts` (and this file) up.
Then Vercel must redeploy: if the repo is already imported in Vercel, the
push redeploys on its own — check Deployments for a fresh "Ready". If it
is not imported yet, do the import from GO-LIVE.md Step 5 first (no env
vars are needed for the Twilio route itself).

Your app's address will look like
`https://nonprofit-answer-board-xxxx.vercel.app`. Write down the exact
one from *your* Vercel success screen — Step 3 needs it.

---

## Step 1 — Sign up for Twilio (free trial)

1. Go to **twilio.com** and sign up with your email. It's a free trial —
   it includes a small trial credit, more than enough for this demo.
2. Verify what it asks you to verify (email / your real mobile). Use your
   **real mobile number**, not a VoIP number — trial verification codes
   have the same VoIP problem as Meta's.
3. You land in the **Twilio Console**. Leave the tab open.

> **Never paste Twilio credentials into chat, email, or the GitHub
> repo.** The app only *replies* to messages Twilio forwards; it never
> logs in to Twilio or sends through Twilio's API. The one value it needs
> is the **Auth Token**, only to check that incoming requests really come
> from Twilio: copy it from Twilio Console → Account Info and set it as
> `TWILIO_AUTH_TOKEN` in your hosting env screen (never anywhere else).
> **Required in production** — unsigned requests get 401. If a proxy
> changes the URL Twilio calls, set `TWILIO_WEBHOOK_URL` to the exact
> URL pasted in Step 4.

## Step 2 — Push + deploy (see the ⚠️ note at the top)

Tell Muse **"push the Twilio code to the repo"**, then confirm in
Vercel that a fresh deployment is **Ready**. Quick check: open
`https://<your-app>.vercel.app/api/twilio-whatsapp` in the browser — it
should say the Twilio WhatsApp webhook is up. If it 404s, the new code
is not deployed yet.

## Step 3 — Open the WhatsApp Sandbox and note 2 things

In the Twilio Console:

1. Left menu: **Messaging → Try it out → Send a WhatsApp message**.
   (If you don't see Messaging, use the Console search box and type
   "WhatsApp Sandbox".)
2. The Sandbox page shows:
   - a **shared sandbox number** (a WhatsApp number Twilio lends to all
     trial users, looks like +1 415-xxx-xxxx) — you will WhatsApp *this*
     number;
   - a **join code**, two words like `join happy-tiger` — write both
     down exactly.

## Step 4 — Point the Sandbox at your app (the webhook)

Still on the Sandbox page, find the **Sandbox settings** section:

1. In **"When a message comes in"**, paste:
   `https://<your-app-from-step-2>.vercel.app/api/twilio-whatsapp`
   (Use your real app address. The path must end in
   `/api/twilio-whatsapp`.)
2. Make sure the method next to it is **POST**.
3. Click **Save**.

## Step 5 — Join the Sandbox from your phone

1. On your phone, open WhatsApp and start a chat with the **sandbox
   number** from Step 3.
2. Send exactly the join message: `join <your-two-words>`
   (e.g. `join happy-tiger` — yours will differ).
3. Twilio replies confirming you joined. Only numbers that have joined
   can use the sandbox — that's a Twilio limit, not a bug.

## Step 6 — Text it

1. In the same WhatsApp chat, send any words — try
   `What should our AI policy say?`
2. You should get **2 messages back**: the policy board (Encouraged /
   Ask first / Off-limits) and the **Pick a starter workflow** numbered
   menu with Next steps.
3. Reply **1**. You should get a short "You picked Grant draft"
   confirmation plus the menu again. **2** = Donor thank-you,
   **3** = Board summary.

If nothing comes back: in the Twilio Console, open **Monitor → Logs →
Errors** (and Messaging logs) while you text again — the webhook calls
show there, and Muse can read a screenshot of them and tell you which
step is off. Also re-check Step 2's browser check.

---

## Sandbox limits (accepted, on purpose)

- **Joined numbers only.** Each phone must send the join message first;
  nobody else can reach the demo.
- **The join expires after about 3 days** of no use (Twilio drops the
  sandbox session). Fix: send the join message again.
- **Trial limits.** The free trial has a small message allowance (the
  Plan B note counted 100 WhatsApp messages in the trial units) and
  trial messages can carry a Twilio trial note. Fine for a demo, not
  for real users.
- **Plain text only.** No button card, no list card — those are Meta
  WhatsApp features. The workflows are a numbered menu instead. The
  board content is unchanged.
- **Same v1 limit as the Meta route:** any text gets the same sample
  board — there is no model call yet. Wiring the model in is v2.

## What was verified locally (Dec 14, in the sandbox)

- New route: `src/app/api/twilio-whatsapp/route.ts` — dependency-free
  (no Twilio SDK, no credentials). It reads Twilio's form-encoded
  `Body` field and answers with TwiML (`text/xml`): board + menu for
  any text, "You picked ..." + menu for `1` / `2` / `3`.
- `npm run typecheck` — pass.
- `npm run build` — pass; `/api/twilio-whatsapp` is in the production
  route list. (Build used a placeholder `THESYS_API_KEY` in the shell
  only — the pre-existing web chat route requires one; nothing was
  written to any file.)
- Production server (`npm run start`) + curl:
  - `POST /api/twilio-whatsapp` with form-encoded `Body=hello` → **200,
    `Content-Type: text/xml`**, TwiML with 2 messages: the full policy
    board (Encouraged / Ask first / Off-limits, invented-sample label)
    and the numbered menu (1 Grant draft / 2 Donor thank-you /
    3 Board summary + Next steps).
  - `POST` with `Body=1` → TwiML: "You picked “Grant draft”. Choice
    saved ..." + the menu again. `Body=3` → "You picked
    “Board summary”..." + menu.
  - `GET /api/twilio-whatsapp` → 200 plain text ("webhook is up") —
    the browser check used in Step 2.
