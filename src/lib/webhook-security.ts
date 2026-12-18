/**
 * Webhook authenticity checks (node:crypto only, no SDKs) + message dedupe.
 *
 * Secret unset: allowed outside production (warning logged) so the local
 * dry-run flow keeps working; in production it refuses with 500.
 */

import { createHmac, timingSafeEqual } from "node:crypto";

export type SignatureCheck =
  | { ok: true }
  | { ok: false; response: Response };

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

function missingSecret(name: string): SignatureCheck {
  if (process.env.NODE_ENV === "production") {
    console.error(`[webhook] ${name} is not set; refusing request`);
    return {
      ok: false,
      response: new Response(`${name} is not set on the server`, {
        status: 500,
      }),
    };
  }
  console.warn(`[webhook] ${name} is not set; skipping signature check (non-production only)`);
  return { ok: true };
}

const unauthorized = (): SignatureCheck => ({
  ok: false,
  response: new Response("Invalid signature", { status: 401 }),
});

/** Meta: X-Hub-Signature-256 = "sha256=" + HMAC-SHA256(appSecret, rawBody). */
export function verifyMetaSignature(
  rawBody: string,
  header: string | null,
): SignatureCheck {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) return missingSecret("WHATSAPP_APP_SECRET");
  if (!header) return unauthorized();
  const expected =
    "sha256=" + createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqual(expected, header) ? { ok: true } : unauthorized();
}

/**
 * Twilio: X-Twilio-Signature = base64(HMAC-SHA1(authToken,
 * fullUrl + each POST param name+value, params sorted by name)).
 * TWILIO_WEBHOOK_URL overrides the URL (for proxies that rewrite it).
 */
export function verifyTwilioSignature(
  req: Request,
  params: URLSearchParams,
): SignatureCheck {
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!token) return missingSecret("TWILIO_AUTH_TOKEN");
  const header = req.headers.get("x-twilio-signature");
  if (!header) return unauthorized();
  const url = process.env.TWILIO_WEBHOOK_URL || req.url;
  const entries = [...params.entries()].sort(([a, av], [b, bv]) =>
    a < b ? -1 : a > b ? 1 : av < bv ? -1 : av > bv ? 1 : 0,
  );
  const data = url + entries.map(([k, v]) => k + v).join("");
  const expected = createHmac("sha1", token).update(data).digest("base64");
  return safeEqual(expected, header) ? { ok: true } : unauthorized();
}

// --- In-memory TTL dedupe (per instance; not durable across serverless). ---

const SEEN_TTL_MS = 60 * 60 * 1000;
const seen = new Map<string, number>();

/** Returns true if `id` was already seen within the TTL; records it otherwise. */
export function alreadySeen(id: string): boolean {
  const now = Date.now();
  for (const [key, expires] of seen) {
    if (expires <= now) seen.delete(key);
    else break; // insertion order == expiry order
  }
  if (seen.has(id)) return true;
  seen.set(id, now + SEEN_TTL_MS);
  return false;
}
