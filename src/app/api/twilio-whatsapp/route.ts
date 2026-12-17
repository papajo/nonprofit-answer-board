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
 *   "1" / "2" / "3" -> "You picked ..." confirmation + the menu again
 *
 * Trade-off vs the Meta route (src/app/api/whatsapp): the Sandbox sends
 * plain text only, so the button card and list card become a numbered
 * text menu. The board content is the same invented sample data
 * ("Sunshine Seniors of Tampa Bay", fictional, labelled invented in the
 * messages themselves). No model call — same fixed sample board as v1.
 */

import { verifyTwilioSignature } from "@/lib/webhook-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The sample policy board — same text the Meta route's compiled
 *  payload carries (see whatsapp-payload.json, message 1). */
const BOARD_TEXT = [
  "*AI policy — Sunshine Seniors of Tampa Bay*",
  "",
  "Invented sample data — demo only; this sample org is fictional. You asked: *What should our AI policy say?*",
  "",
  "*Org:* Sunshine Seniors of Tampa Bay (fictional sample org)",
  "*Team:* 6 staff, 20 volunteers",
  "*Work:* Rides, check-in calls, and tech help for seniors living alone",
  "",
  "*Encouraged* — safe to do today",
  "• Draft donor thank-you notes — a human reads and signs every note",
  "• Summarise board meetings — one page the board can check",
  "• First draft of a grant application — staff add the real numbers and story",
  "• Rewrite flyers in plain English or Spanish — staff approve the final text",
  "",
  "*Ask first* — a named person approves",
  "• Post anything public — the exact words are approved first",
  "• Use a real client's story or photo — needs that person's written OK",
  "• Email a whole donor list — a human checks the list first",
  "",
  "*Off-limits* — never in AI tools",
  "• Passwords or bank / card details",
  "• A senior's health or personal details",
  "• AI sending a message with no human check",
  "• AI making the final call on who gets help — people decide about people",
].join("\n");

/** The 3 starter workflows, as a numbered menu (plain-text stand-in for
 *  the Meta route's button card). */
const WORKFLOWS: Record<string, string> = {
  "1": "Grant draft",
  "2": "Donor thank-you",
  "3": "Board summary",
};

/** Starter workflows + next steps (the Meta route's list card), as text. */
const MENU_TEXT = [
  "*Pick a starter workflow*",
  "AI drafts, a named human checks, a human sends. AI never sends anything alone.",
  "",
  "Reply with a number:",
  "1 — Grant draft",
  "2 — Donor thank-you",
  "3 — Board summary",
  "",
  "*Next steps*",
  "• Run one workflow — pick one workflow and run it once this week",
  "• Read Off-limits aloud — 5 minutes at the next staff meeting",
  "• Save this board — shared drive or a printed copy for all staff",
  "• Book a review — 30 minutes in two weeks: what felt risky?",
  "",
  "Invented sample data — demo only",
].join("\n");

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

  const picked = WORKFLOWS[incoming];
  if (picked) {
    return twiml([
      `You picked “${picked}”. Choice saved — pick another workflow any time, or send any text to see the full board again (no new AI call was made).`,
      MENU_TEXT,
    ]);
  }

  // Any other text (including the first message): the full board + menu.
  return twiml([BOARD_TEXT, MENU_TEXT]);
}

/** Browser health check — handy for confirming the deployed URL is live
 *  before pointing Twilio's Sandbox webhook at it. */
export async function GET() {
  return new Response(
    "Twilio WhatsApp webhook for the Nonprofit Answer Board is up. Twilio Sandbox should POST here.",
    { status: 200, headers: { "Content-Type": "text/plain" } },
  );
}
