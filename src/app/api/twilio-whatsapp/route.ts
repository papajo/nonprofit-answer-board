/**
 * Twilio WhatsApp Sandbox webhook for the Nonprofit Answer Board.
 *
 * Plan B demo path (Dec 14): Meta's account confirmation is blocked by a
 * lost phone number, so this route demos the same sample board through
 * Twilio's WhatsApp Sandbox instead — no Meta developer app needed.
 *
 * How Twilio Sandbox works: Twilio POSTs each incoming WhatsApp message
 * to this URL as form-encoded fields (Body, From, To, ...). Whatever
 * TwiML (XML) this route answers with is sent back to the sender as
 * WhatsApp message(s). Reply-only flow: no SDK, no outbound API call.
 * Requests are authenticated by X-Twilio-Signature (TWILIO_AUTH_TOKEN,
 * see src/lib/webhook-security.ts).
 *
 * Interaction (stateless, one message at a time):
 *   any text        -> the sample policy board + a numbered menu
 *   "1" / "2" / "3" -> that workflow's three-step card + the menu again
 *
 * Trade-off vs the Meta route (src/app/api/whatsapp): the Sandbox sends
 * plain text only, so the button card and list card become a numbered
 * text menu. The board content is the same invented sample data
 * ("Sunshine Seniors of Tampa Bay", fictional, labelled invented in the
 * messages themselves). No model call. All text comes from
 * src/lib/sample-content.ts (built from src/lib/nonprofit.ts).
 */

import { boardText, menuText, workflowByDigit, workflowCardText } from "@/lib/sample-content";
import { liveAnswerText } from "@/lib/whatsapp";
import { verifyTwilioSignature } from "@/lib/webhook-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Build a TwiML reply. Each string becomes its own WhatsApp message,
 *  mirroring the Meta route's separate board / card messages (and
 *  keeping each message under WhatsApp's length limit). */
function twiml(messages: string[]): Response {
  const body =
    `<?xml version="1.0" encoding="UTF-8"?>` +
    `<Response>` +
    messages.map((m) => `<Message>${escapeXml(m)}</Message>`).join("") +
    `</Response>`;
  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "text/xml; charset=utf-8" },
  });
}

export async function POST(req: Request) {
  let incoming = "";
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(await req.text());
  } catch {
    // Not form-encoded — Twilio always sends form-encoded, so this is a
    // bad/manual request. Answer with an empty TwiML (200, no reply)
    // rather than an error Twilio would retry.
    return twiml([]);
  }

  const check = verifyTwilioSignature(req, params);
  if (!check.ok) return check.response;
  incoming = (params.get("Body") ?? "").trim();

  const picked = workflowByDigit(incoming);
  if (picked) return twiml([workflowCardText(picked), menuText()]);

  // Opt-in live answer (WHATSAPP_LIVE_ANSWERS=true); on failure an apology
  // goes out ahead of the sample board.
  const live = await liveAnswerText(incoming);
  if (live && "text" in live) return twiml([live.text]);

  // Any other text (including the first message): the full board + menu.
  return twiml([...(live ? [live.apology] : []), boardText(), menuText()]);
}

/** Browser health check — handy for confirming the deployed URL is live
 *  before pointing Twilio's Sandbox webhook at it. */
export async function GET() {
  return new Response(
    "Twilio WhatsApp webhook for the Nonprofit Answer Board is up. Twilio Sandbox should POST here.",
    { status: 200, headers: { "Content-Type": "text/plain" } },
  );
}
