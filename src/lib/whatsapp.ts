/**
 * WhatsApp transport for the Nonprofit Answer Board (v1 — demo).
 *
 * The compile half is exactly what scripts/whatsapp-proof.mjs proved:
 * a fixed OpenUI Lang program (the sample policy answer) compiled by
 * @openuidev/channels' whatsappChannel into WhatsApp Cloud API payloads.
 * No model call: any incoming text gets this sample board back. A live v2
 * would call the model with the WhatsApp system prompt instead.
 *
 * Sending is env-driven:
 *   WHATSAPP_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID set  -> real sends to
 *     https://graph.facebook.com/<WHATSAPP_GRAPH_API_VERSION, default v23.0>/<phone_number_id>/messages
 *   either missing -> DRY-RUN: payloads are logged (and appended to
 *     WHATSAPP_DRY_RUN_LOG as JSON lines when that var is set) instead of
 *     sent, so the webhook can be tested end-to-end with no secrets.
 *
 * Per-sender render state is kept in an in-memory Map. That is fine for a
 * local demo and a single-instance deploy, but it is NOT durable: on
 * serverless (Vercel) it can vanish between requests, and button taps then
 * fall back to the program's initial state. A production version needs a
 * real store (the channels package's MessageStore, e.g. Redis/DB) — see
 * GO-LIVE.md.
 */

import { appendFile } from "node:fs/promises";

import { createEngine, type Snapshot } from "@openuidev/channels";
import {
  whatsappChannel,
  decodeReplyId,
  type WaMessage,
} from "@openuidev/channels/whatsapp";

/**
 * The fixed sample program — the same one the proof script compiles.
 * Content is the invented sample data from src/lib/nonprofit.ts
 * ("Sunshine Seniors of Tampa Bay", fictional, labelled invented in the
 * messages themselves). No real org data.
 */
export const SAMPLE_PROGRAM = [
  "root = Root([head, intro, facts, enc, ask, off, pick, next])",
  '$workflow = ""',
  '$nextStep = ""',
  'head = Header("AI policy — Sunshine Seniors of Tampa Bay")',
  'intro = Text("Invented sample data — demo only; this sample org is fictional. You asked: *What should our AI policy say?*")',
  'facts = Fields([Field("Org", "Sunshine Seniors of Tampa Bay (fictional sample org)"), Field("Team", "6 staff, 20 volunteers"), Field("Work", "Rides, check-in calls, and tech help for seniors living alone")])',
  'enc = Markdown("*Encouraged* — safe to do today\\n• Draft donor thank-you notes — a human reads and signs every note\\n• Summarise board meetings — one page the board can check\\n• First draft of a grant application — staff add the real numbers and story\\n• Rewrite flyers in plain English or Spanish — staff approve the final text")',
  'ask = Markdown("*Ask first* — a named person approves\\n• Post anything public — the exact words are approved first\\n• Use a real client\'s story or photo — needs that person\'s written OK\\n• Email a whole donor list — a human checks the list first")',
  'off = Markdown("*Off-limits* — never in AI tools\\n• Passwords or bank / card details\\n• A senior\'s health or personal details\\n• AI sending a message with no human check\\n• AI making the final call on who gets help — people decide about people")',
  'pick = Card("*Pick a starter workflow*\\nAI drafts, a named human checks, a human sends. AI never sends anything alone.", [Button("Grant draft", Action([@Set($workflow, "grant-draft")])), Button("Donor thank-you", Action([@Set($workflow, "donor-thank-you")])), Button("Board summary", Action([@Set($workflow, "board-summary")]))], "Invented sample data — demo only")',
  'next = Select("Next steps", $nextStep, "What will you do next?", [Option("run-workflow", "Run one workflow", "Pick one workflow and run it once this week"), Option("read-off-limits", "Read Off-limits aloud", "5 minutes at the next staff meeting"), Option("save-board", "Save this board", "Shared drive or a printed copy for all staff"), Option("book-review", "Book a review", "30 minutes in two weeks: what felt risky?")])',
].join("\n");

const engine = createEngine(whatsappChannel, { quiet: true });

/** Last render state per sender (WhatsApp wa_id). In-memory demo store. */
const sessions = new Map<string, Snapshot>();

export function whatsappConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID,
  );
}

/**
 * Send one compiled message to a recipient. Adds the Cloud API envelope
 * (messaging_product + to) exactly as a transport should. In dry-run mode
 * (WhatsApp env vars missing) it logs the would-send payload instead.
 */
export async function sendWhatsAppMessage(
  to: string,
  message: WaMessage,
): Promise<void> {
  const payload = { messaging_product: "whatsapp", to, ...message };

  if (!whatsappConfigured()) {
    console.log(
      `[whatsapp:dry-run] would send to ${to}: ${JSON.stringify(payload)}`,
    );
    const logPath = process.env.WHATSAPP_DRY_RUN_LOG;
    if (logPath) {
      await appendFile(logPath, JSON.stringify(payload) + "\n").catch(
        () => undefined,
      );
    }
    return;
  }

  const res = await fetch(
    `https://graph.facebook.com/${process.env.WHATSAPP_GRAPH_API_VERSION || "v23.0"}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    // Never let a failed send crash the webhook — Meta retries on non-200,
    // which would duplicate the messages that did go out.
    console.error(
      `[whatsapp] send to ${to} failed: ${res.status} ${await res
        .text()
        .catch(() => "")}`,
    );
  }
}

async function sendAll(to: string, messages: WaMessage[]): Promise<void> {
  for (const message of messages) {
    await sendWhatsAppMessage(to, message);
  }
}

/** A text message arrived: render the sample board and send all of it. */
export async function handleTextMessage(from: string): Promise<void> {
  const result = await engine.renderState(SAMPLE_PROGRAM);
  sessions.set(from, result.state);
  await sendAll(from, result.output);
}

/**
 * A button tap or list pick arrived. `replyId` is the id Meta sends back
 * (interactive.button_reply.id / interactive.list_reply.id); `title` is the
 * label the user tapped, which Meta includes in the same payload.
 *
 * The tap re-renders the saved program with the new state — no model call.
 * Because WhatsApp messages can't be edited, the re-rendered interactive
 * cards go out as new messages, preceded by a short confirmation naming
 * the tap. The big policy text message is not re-sent (it hasn't changed).
 */
export async function handleInteractiveReply(
  from: string,
  replyId: string,
  title?: string,
): Promise<void> {
  let decoded: { actionId: string; value?: string } | null = null;
  try {
    decoded = decodeReplyId(replyId);
  } catch {
    decoded = null;
  }
  if (!decoded) {
    console.warn(`[whatsapp] undecodable reply id from ${from}: ${replyId}`);
    await handleTextMessage(from);
    return;
  }

  const priorState =
    sessions.get(from) ?? (await engine.renderState(SAMPLE_PROGRAM)).state;
  const after = await engine.applyAction(
    SAMPLE_PROGRAM,
    priorState,
    decoded.actionId,
    decoded.value,
  );
  sessions.set(from, after.state);

  const label = title?.trim() ? `“${title.trim()}”` : "that option";
  await sendWhatsAppMessage(from, {
    type: "text",
    text: {
      body: `You picked ${label}. Choice saved — the board below is re-rendered with it (no new AI call was made).`,
    },
  });
  await sendAll(
    from,
    after.output.filter((m) => m.type === "interactive"),
  );
}
