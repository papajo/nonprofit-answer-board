/**
 * Sign / send sample webhooks for local testing of the signature checks.
 *
 *   WHATSAPP_APP_SECRET=... node scripts/sign-webhook.mjs meta scripts/sample-webhook-text.json [url]
 *   TWILIO_AUTH_TOKEN=...   node scripts/sign-webhook.mjs twilio "Body=hello&From=whatsapp:+15550000000" [url]
 *
 * Default urls: http://localhost:3000/api/whatsapp and /api/twilio-whatsapp.
 * Pass --print to only print the signature header instead of POSTing.
 * With TWILIO_WEBHOOK_URL set on the server, pass that same url here.
 * Secrets come from the environment only; nothing is stored.
 */
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const printOnly = args.includes("--print");
const [kind, input, urlArg] = args.filter((a) => a !== "--print");

if (kind === "meta") {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) throw new Error("Set WHATSAPP_APP_SECRET");
  const body = readFileSync(input, "utf8");
  const sig = "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
  if (printOnly) console.log(sig);
  else {
    const res = await fetch(urlArg ?? "http://localhost:3000/api/whatsapp", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Hub-Signature-256": sig },
      body,
    });
    console.log(res.status, await res.text());
  }
} else if (kind === "twilio") {
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!token) throw new Error("Set TWILIO_AUTH_TOKEN");
  const url = urlArg ?? "http://localhost:3000/api/twilio-whatsapp";
  const params = new URLSearchParams(input);
  const data =
    url +
    [...params.entries()]
      .sort(([a, av], [b, bv]) => (a < b ? -1 : a > b ? 1 : av < bv ? -1 : av > bv ? 1 : 0))
      .map(([k, v]) => k + v)
      .join("");
  const sig = createHmac("sha1", token).update(data).digest("base64");
  if (printOnly) console.log(sig);
  else {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "X-Twilio-Signature": sig },
      body: params.toString(),
    });
    console.log(res.status, await res.text());
  }
} else {
  console.error("Usage: sign-webhook.mjs <meta|twilio> <payload-file|form-string> [url] [--print]");
  process.exit(1);
}
