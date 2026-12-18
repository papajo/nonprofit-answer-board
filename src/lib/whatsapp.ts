/**
 * WhatsApp transport for the Nonprofit Answer Board (v1 — demo).
 *
 * The compile half is exactly what scripts/whatsapp-proof.mjs proved:
 * a fixed OpenUI Lang program (the sample policy answer) compiled by
 * @openuidev/channels' whatsappChannel into WhatsApp Cloud API payloads.
 * By default there is no model call: any incoming text gets this sample
 * board back. With WHATSAPP_LIVE_ANSWERS=true free text goes to the model
 * instead (src/lib/whatsapp-live.ts), falling back to the sample board.
 *
 * Sending is env-driven:
 *   WHATSAPP_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID set  -> real sends to
 *     https://graph.facebook.com/<WHATSAPP_GRAPH_API_VERSION, default v23.0>/<phone_number_id>/messages
 *   either missing -> DRY-RUN: payloads are logged (and appended to
 *     WHATSAPP_DRY_RUN_LOG as JSON lines when that var is set) instead of
 *     sent, so the webhook can be tested end-to-end with no secrets.
 *
 * Per-sender render state lives in a SessionStore (src/lib/session-store.ts):
 * in-memory with a TTL and a size cap. It is NOT durable across instances or
 * cold starts; an expired/missing session re-renders from the sample program.
 * A production version plugs in Redis/DB via setSessionStore() — see GO-LIVE.md.
 */

import { appendFile } from "node:fs/promises";

import { createEngine } from "@openuidev/channels";
import {
  whatsappChannel,
  decodeReplyId,
  type WaMessage,
} from "@openuidev/channels/whatsapp";

import { MemorySessionStore, type SessionStore } from "@/lib/session-store";
import { buildSampleProgram, workflowById, workflowCardText } from "@/lib/sample-content";
import { generateLiveProgram, liveAnswersEnabled } from "@/lib/whatsapp-live";

/** The fixed sample program (built from src/lib/nonprofit.ts). */
export const SAMPLE_PROGRAM = buildSampleProgram();

const engine = createEngine(whatsappChannel, { quiet: true });

let sessions: SessionStore = new MemorySessionStore();

/** Swap in a durable store (Redis/DB) — see src/lib/session-store.ts. */
export function setSessionStore(store: SessionStore): void {
  sessions = store;
}

const APOLOGY =
  "Sorry — I couldn't put together a live answer just now. Here is our sample board instead.";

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

/**
 * The channel turns an unparseable program into a generic "could not render"
 * message instead of throwing; users must never see that, so detect it.
 */
function isRenderError(result: { text: string }): boolean {
  return result.text === whatsappChannel.errorMessage().text;
}

/** Render a program, remember it for `from`, and send every message. */
async function renderAndSend(from: string, program: string): Promise<number> {
  const result = await engine.renderState(program);
  if (result.output.length === 0 || (program !== SAMPLE_PROGRAM && isRenderError(result))) return 0;
  await sessions.set(from, { program, state: result.state });
  await sendAll(from, result.output);
  return result.output.length;
}

/**
 * Twilio path: the live answer as plain text (the Sandbox has no interactive
 * messages). Returns null when live answers are off; throws nothing — on any
 * failure returns { apology } so the caller can add it before the sample board.
 */
export async function liveAnswerText(
  question: string,
): Promise<{ text: string } | { apology: string } | null> {
  if (!liveAnswersEnabled() || !question.trim()) return null;
  try {
    const result = await engine.renderState(await generateLiveProgram(question));
    if (!result.text.trim() || isRenderError(result)) throw new Error("model answer compiled to no text");
    return { text: result.text };
  } catch (err) {
    console.error(
      "[whatsapp] live answer failed, using the sample board:",
      err instanceof Error ? err.message : "unknown error",
    );
    return { apology: APOLOGY };
  }
}

/**
 * A text message arrived. Default: send the sample board. With live answers
 * on, ask the model first; on ANY failure log it server-side, apologise in
 * plain English (no error details) and send the sample board.
 */
export async function handleTextMessage(from: string, text?: string): Promise<void> {
  if (liveAnswersEnabled() && text?.trim()) {
    try {
      const program = await generateLiveProgram(text);
      if ((await renderAndSend(from, program)) > 0) return;
      throw new Error("model answer compiled to no messages");
    } catch (err) {
      console.error(
        "[whatsapp] live answer failed, using the sample board:",
        err instanceof Error ? err.message : "unknown error",
      );
      await sendWhatsAppMessage(from, { type: "text", text: { body: APOLOGY } });
    }
  }
  await renderAndSend(from, SAMPLE_PROGRAM);
}

/**
 * A button tap or list pick arrived. `replyId` is the id Meta sends back
 * (interactive.button_reply.id / interactive.list_reply.id); `title` is the
 * label the user tapped.
 *
 * The tap re-renders the saved program with the new state — no model call.
 * Picking a starter workflow sends its three-step card, then the interactive
 * cards again (WhatsApp messages can't be edited, so they go out as new
 * messages). Any other pick just names the choice and re-sends the cards.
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

  // Expired or missing session: re-render from the sample program.
  const session = (await sessions.get(from)) ?? {
    program: SAMPLE_PROGRAM,
    state: (await engine.renderState(SAMPLE_PROGRAM)).state,
  };
  const after = await engine.applyAction(
    session.program,
    session.state,
    decoded.actionId,
    decoded.value,
  );
  const workflow = workflowById(after.state.$workflow);
  // Clear the pick so choosing the same workflow again still counts as a tap.
  await sessions.set(from, {
    program: session.program,
    state: workflow ? { ...after.state, $workflow: "" } : after.state,
  });

  const label = title?.trim() ? `“${title.trim()}”` : "that option";
  await sendWhatsAppMessage(from, {
    type: "text",
    text: { body: workflow ? workflowCardText(workflow) : `You picked ${label}.` },
  });
  await sendAll(
    from,
    after.output.filter((m) => m.type === "interactive"),
  );
}
