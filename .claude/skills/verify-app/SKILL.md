---
name: verify-app
description: Launch the Nonprofit Answer Board and verify it works end to end (pages and both WhatsApp webhooks). Use after any change to confirm the real app still behaves.
---

# Verify the app

No database and no persistent state; without WhatsApp credentials the sender logs `[whatsapp:dry-run] would send ...` lines to the server's stdout. No secrets are needed.

## 1. Launch (empty data dir)
```bash
env -u THESYS_API_KEY npm run build
PORT=3111 WHATSAPP_VERIFY_TOKEN=verify-local npx next start -p 3111 > /tmp/verify-app.log 2>&1 &
echo $! > /tmp/verify-app.pid
```
Run in place from the repo root. The server log `/tmp/verify-app.log` starts empty each run.

## 2. Doctor
`npm run typecheck`, `npm run lint` (0 errors), and `curl -s -o /dev/null -w '%{http_code}' localhost:3111/` returns 200. Wait up to 30s for the port.

## 3. Drive (real routes)
```bash
B=http://localhost:3111
curl -s -o /dev/null -w '/ %{http_code}\n' $B/
curl -s -o /dev/null -w '/board %{http_code}\n' $B/board
curl -s "$B/api/whatsapp?hub.mode=subscribe&hub.verify_token=verify-local&hub.challenge=abc123"   # -> abc123
curl -s -o /dev/null -w 'bad token %{http_code}\n' "$B/api/whatsapp?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=x"  # 403
curl -s -o /dev/null -w 'text %{http_code}\n' -H 'content-type: application/json' --data @scripts/sample-webhook-text.json $B/api/whatsapp   # 200
curl -s -o /dev/null -w 'tap %{http_code}\n'  -H 'content-type: application/json' --data @scripts/sample-webhook-tap.json  $B/api/whatsapp   # 200
curl -s -H 'content-type: application/x-www-form-urlencoded' --data 'Body=hi&From=whatsapp%3A%2B15559990000' $B/api/twilio-whatsapp  # TwiML <Response>
curl -s -H 'content-type: application/x-www-form-urlencoded' --data 'Body=1&From=whatsapp%3A%2B15559990000' $B/api/twilio-whatsapp   # "You picked ..."
```
The chat at `/` needs `THESYS_API_KEY` for model answers; without it only the page shell is checked.

## 4. Evidence
Paste the status codes above, `grep -c 'whatsapp:dry-run' /tmp/verify-app.log` (> 0: compiled messages from the Meta POSTs) and `tail /tmp/verify-app.log` (no stack traces).

## 5. Cleanup
```bash
kill "$(cat /tmp/verify-app.pid)"; rm -f /tmp/verify-app.pid /tmp/verify-app.log
```

## Feature map
1. Chat answer UI at `/` — model-written OpenUI Lang rendered live (needs `THESYS_API_KEY`).
2. Sample policy board at `/board` — static invented-data board.
3. Meta WhatsApp webhook `/api/whatsapp` — verify handshake; text -> 3-message board; button/list tap -> re-rendered cards.
4. Twilio Sandbox webhook `/api/twilio-whatsapp` — text -> board + numbered menu; `1`/`2`/`3` -> confirmation.
5. Offline proof `node scripts/whatsapp-proof.mjs` — compiles OpenUI Lang to WhatsApp payloads.
