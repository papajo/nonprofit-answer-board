# Nonprofit Answer Board

Plain-English AI policy and workflow screens for small nonprofits. A staff member asks a question
("What should our AI policy say?"), a model writes an [OpenUI](https://www.openui.com) answer, and
the app renders it as an interactive board. The same kind of answer can be sent over WhatsApp as
native interactive messages.

> **Sample data only.** The demo organisation, "Sunshine Seniors of Tampa Bay", is invented. Nothing
> in the sample board describes a real organisation, and the board labels itself as invented.

Built with Next.js 16 (App Router), React 19, the Vercel AI SDK and OpenUI Cloud (`@openuidev/*`).
Before changing OpenUI-related code, read [AGENTS.md](AGENTS.md).

## Setup

Requires Node.js 20 or newer. This is an npm project.

```bash
npm install
cp .env.example .env.local   # then fill in values yourself; never commit them
npm run dev                  # http://localhost:3000
```

`npm run dev` first runs `npm run generate`, which rebuilds `src/generated/spec.json` from
`src/lib/library.ts`. Run `npm run generate` after changing the component library.

### Environment variables

Names come from `.env.example`; all values start empty.

| Variable | Purpose |
| --- | --- |
| `THESYS_API_KEY` | OpenUI Gateway key for the chat API. Create it with `npm run generate:apiKey`. Read lazily, so `npm run build` works without it. |
| `WHATSAPP_VERIFY_TOKEN` | A word you choose; also entered in the Meta webhook setup. |
| `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | Meta Cloud API sending. If either is missing, sends are dry-run only. |
| `WHATSAPP_APP_SECRET` | Verifies Meta webhook signatures (required in production). |
| `WHATSAPP_GRAPH_API_VERSION` | Graph API version for sends; blank uses the built-in default. |
| `TWILIO_AUTH_TOKEN`, `TWILIO_WEBHOOK_URL` | Verifies Twilio Sandbox webhook signatures; the URL is optional, for proxies. |
| `DEMO_USER_ID`, `APP_ID` | Local demo identity and app separation. |
| `PUBLIC_DEMO` | Set to `true` on public deploys: only free models are accepted. |

## Routes

- `/` — chat UI.
- `/board` — static sample board.
- `/api/chat` — model streaming (rate-limited; free models only when `PUBLIC_DEMO=true`).
- `/api/whatsapp` — Meta WhatsApp Cloud API webhook (GET verify, POST messages). See [GO-LIVE.md](GO-LIVE.md).
- `/api/twilio-whatsapp` — Twilio WhatsApp Sandbox webhook (form-encoded in, TwiML out). See [GO-LIVE-TWILIO.md](GO-LIVE-TWILIO.md).

## WhatsApp proof script and dry-run mode

`node scripts/whatsapp-proof.mjs` compiles a fixed sample OpenUI Lang program into WhatsApp
interactive message payloads with `@openuidev/channels`, with no model call and no API key. It writes
`whatsapp-payload.json`.

Without `WHATSAPP_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID`, the Meta route runs in dry-run mode:
it logs `[whatsapp:dry-run] would send to ...` to stdout instead of calling Meta. Set
`WHATSAPP_DRY_RUN_LOG` to a file path to also append each payload as a JSON line. Sample inbound
payloads are in `scripts/sample-webhook-*.json`; `scripts/sign-webhook.mjs` signs them for local tests.

## Scripts

| Command | What it does |
| --- | --- |
| `npm test` | Run the vitest suite. |
| `npm run typecheck` | TypeScript check. |
| `npm run lint` | ESLint. |
| `npm run build` | Production build. |
| `npm run deploy` | Deploy to Vercel with the pinned OpenUI CLI. |

CI (`.github/workflows/ci.yml`) runs install, typecheck, lint, test and build on pull requests and
pushes to `main`.

See [HOW-IT-WORKS.md](HOW-IT-WORKS.md) for more on how the board and WhatsApp flow fit together.
