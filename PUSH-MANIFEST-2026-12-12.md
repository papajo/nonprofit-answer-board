# WhatsApp push manifest — 2026-12-12

Target repo: papajo/nonprofit-answer-board (currently web-only version).
Push = add/replace only these, on top of the existing repo:

NEW
- src/app/api/whatsapp/route.ts (webhook: verify handshake + message/tap handling)
- src/lib/whatsapp.ts (payload compiler wiring)
- scripts/whatsapp-proof.mjs, scripts/sample-webhook-text.json, scripts/sample-webhook-tap.json
- GO-LIVE.md, HOW-IT-WORKS.md, PUSH-MANIFEST-2026-12-12.md
- whatsapp-payload.json, whatsapp-system-prompt.txt (proof artifacts, sample org labelled invented)

CHANGED
- package.json + package-lock.json (one added dependency: @openuidev/channels ^0.3.0)
- .env.example (adds WHATSAPP_VERIFY_TOKEN / WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID, all empty)
- .gitignore (adds !.env.example so the example file actually commits; ignores whatsapp-dry-run-log.jsonl)

DO NOT PUSH
- node_modules/, .next/, tsconfig.tsbuildinfo, whatsapp-dry-run-log.jsonl, any .env (none exists in this copy)

Verified 2026-12-12: no token-shaped strings in the copy; .env.example values empty except DEMO_USER_ID/APP_ID defaults.
After push: joshi's Meta + Vercel steps are in GO-LIVE.md (30-45 min, free test number).
