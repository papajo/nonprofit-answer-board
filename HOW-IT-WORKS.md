# Nonprofit Answer Board on WhatsApp — proof of concept

**What this is:** a working proof, built in a sandbox copy of the Nonprofit
Answer Board, that the *same* OpenUI Lang answer the web app produces can be
compiled into native WhatsApp interactive messages. No model call, no API
key, nothing sent to WhatsApp — the compile step only.

Sample data: everything here uses the app's invented sample org, "Sunshine
Seniors of Tampa Bay", and is labelled invented in the payloads themselves.
No real org data anywhere.

## (a) What the script proved

The sample content is edited in one place, `src/lib/nonprofit.ts`;
`src/lib/sample-content.ts` builds the sample program and the Twilio text from
it, and the script below bundles that same code (so `whatsapp-payload.json`
and `whatsapp-system-prompt.txt` regenerate from it).

Script: `scripts/whatsapp-proof.mjs` — run it with:

```bash
node scripts/whatsapp-proof.mjs
```

It does three things, all with the real published package
(`@openuidev/channels` v0.3.0, installed fresh in this copy):

1. **Builds the WhatsApp system prompt** with `buildSystemPrompt()` from
   `@openuidev/channels/whatsapp`, with the nonprofit house rules from
   `src/lib/nonprofit.ts` appended. Result: a 10,375-character prompt, saved
   to `whatsapp-system-prompt.txt`. This is the prompt a live bot would give
   the model so its answers come out in WhatsApp-shaped OpenUI Lang.
2. **Compiles a fixed sample program** (hand-written OpenUI Lang standing in
   for the model's answer to "What should our AI policy say?", content reused
   from `src/lib/nonprofit.ts`) through `createEngine(whatsappChannel)`.
   Result: **3 WhatsApp Cloud API messages** in `whatsapp-payload.json`:
   - a `text` message carrying the whole policy — Encouraged / Ask first /
     Off-limits, each item with its one-line reason;
   - an `interactive` **button** message, "Pick a starter workflow", with the
     3 reply buttons (Grant draft / Donor thank-you / Board summary);
   - an `interactive` **list** message, "Next steps", with 4 tappable
     options, each with a description line.
3. **Simulates a button tap with no model call.** The button's reply id in
   the payload (`chat:{"a":"el_0"}`) was decoded with the package's own
   `decodeReplyId()` → `{ actionId: "el_0" }`, then `engine.applyAction()`
   re-rendered the same program: state went from `$workflow: ""` to
   `$workflow: "grant-draft"`. That is exactly how a live bot would handle
   the tap — re-render, don't re-ask the model.

Short excerpt of the real output (`whatsapp-payload.json`, message 2 of 3 —
the transport adds `messaging_product` and `to`, shown here as the script
saved them):

```json
{
  "messaging_product": "whatsapp",
  "to": "<RECIPIENT_PHONE_INTERNATIONAL_FORMAT>",
  "type": "interactive",
  "interactive": {
    "type": "button",
    "body": {
      "text": "*Pick a starter workflow*\nAI drafts, a named human checks, a human sends. AI never sends anything alone."
    },
    "footer": { "text": "Invented sample data — demo only" },
    "action": {
      "buttons": [
        { "type": "reply", "reply": { "id": "chat:{\"a\":\"el_0\"}", "title": "Grant draft" } },
        { "type": "reply", "reply": { "id": "chat:{\"a\":\"el_1\"}", "title": "Donor thank-you" } },
        { "type": "reply", "reply": { "id": "chat:{\"a\":\"el_2\"}", "title": "Board summary" } }
      ]
    }
  }
}
```

That payload is in the exact shape Meta's WhatsApp Cloud API accepts at
`POST /{phone_number_id}/messages`. The package matched its published docs —
no API surprises. (One detail worth knowing: state keys keep their `$`
prefix in the saved snapshot, e.g. `"$workflow"`.)

## (b) The chain for a live version

1. A staffer messages the nonprofit's **WhatsApp number** ("What should our
   AI policy say?").
2. Meta sends the message to the app's **webhook** (an HTTPS endpoint on the
   deployed app). Optionally the app first POSTs the package's
   `typingIndicator(messageId)` so the staffer sees "typing…".
3. The app calls the model with the **WhatsApp system prompt** (step 1
   above) + the staffer's question. The model answers in **OpenUI Lang** —
   the same language the web app already uses, just the WhatsApp component
   library instead of the web one.
4. `createEngine(whatsappChannel)` compiles the program to `WaMessage[]`
   payloads (proven above). The app saves `{ program, state }` per sender
   in a `SessionStore` (`src/lib/session-store.ts`: in-memory with a TTL and
   a size cap by default; plug in database/Redis for production, or buttons
   fall back to the sample program after a restart).
5. The app adds `messaging_product` + `to` to each payload and POSTs them,
   in order, to the WhatsApp Cloud API with its access token. The staffer
   sees native text + button + list messages.
   In this repo that call is built (`src/lib/whatsapp-live.ts`) but off by
   default: set `WHATSAPP_LIVE_ANSWERS=true` to use it. On any model failure
   the sender gets a short apology plus the sample board.
6. **Taps don't call the model.** A tap comes back to the webhook as a reply
   id; `decodeReplyId()` turns it into an action, `applyInteraction()`
   re-renders the saved program with the new state, and the updated card is
   sent as a **new** message (WhatsApp messages can't be edited). Picking a
   starter workflow shows that workflow's three-step card (AI drafts, a named
   human checks, a human sends). Only a
   genuinely new question costs a model call.

`@openuidev/channels` is deliberately only the payload layer: it never owns
webhooks, tokens, or delivery. The webhook, the model call, and the POSTs to
Meta are the app's own code (a route in this Next.js app would do it).

## (c) What joshi would need to go live (Muse cannot do these)

- [ ] A **Meta (Facebook) developer account and app** — his own login, at
      developers.facebook.com, with the WhatsApp product added.
- [ ] A **WhatsApp Business number**. Meta gives a free **test number**
      inside the developer console (it can message up to 5 recipient numbers
      he registers — enough for a full live demo to himself). A real number
      must be a number not already on WhatsApp, or migrated.
- [ ] A **permanent access token** for that app/number (the console's
      temporary token lasts ~24h; a system-user token is the durable one),
      plus the phone-number ID. These are secrets — they go in the deployed
      app's env, never in the repo.
- [ ] A **public webhook URL**: this app deployed somewhere public (e.g.
      Vercel) with an HTTPS route Meta can reach, and the verify token
      handshake completed in the Meta console.
- [ ] The free **OpenUI key** (`THESYS_API_KEY`) claimed in his own
      terminal, if the model calls go through OpenUI Gateway as the web
      app's do.

**Costs:** the Meta test number is free. On a real number, Meta charges
**per conversation** (a 24-hour window) after a free tier of 1,000
service conversations a month; rates vary by country and by who starts the
conversation (user-initiated "service" conversations are the cheap kind —
that's the category this bot's replies fall in when a staffer writes first).
Model calls are the OpenUI Gateway costs the web app already has.

## (d) WhatsApp limits (from the OpenUI Channels docs / package prompt)

- A **Card holds at most 3 buttons**. For more choices use a **Select
  (list), which holds up to 10 options**. Extras are dropped with a console
  warning.
- **Messages cannot be edited** — every tap or list pick makes the bot send
  the updated card as a new message, so cards should stay short and
  self-contained.
- Button labels are clipped to **20 characters**; list option labels to
  **24**, option descriptions to **72**; card/list header and footer lines
  to **60**.
- Charts don't render natively on WhatsApp: they come back as a marker
  message carrying a `chartId`, which the transport must replace with an
  uploaded image before sending. (This proof uses no charts.)
- While the model generates, the app can POST `typingIndicator(messageId)`
  to show "typing…" on the user's message.

## Files in this proof

- `scripts/whatsapp-proof.mjs` — the whole proof, runnable.
- `whatsapp-payload.json` — the real compiled output, incl. the simulated
  tap and the re-rendered messages.
- `whatsapp-system-prompt.txt` — the WhatsApp system prompt the script
  built (with the nonprofit rules appended).
- Everything else in this folder is the unmodified copy of
  `nonprofit-answer-board` (minus `node_modules`/`.next`/`.env`), with
  `@openuidev/channels` added to its dependencies.
