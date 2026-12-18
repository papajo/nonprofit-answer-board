/**
 * WhatsApp Cloud API webhook for the Nonprofit Answer Board.
 *
 * GET  — Meta's verify-token handshake (hub.mode / hub.verify_token /
 *        hub.challenge), checked against WHATSAPP_VERIFY_TOKEN.
 * POST — incoming WhatsApp webhook events:
 *          text message        -> the compiled sample policy board (3 msgs)
 *          button / list reply -> decodeReplyId + applyAction, re-rendered
 *                                 cards sent back (no model call)
 *        Always answers 200 for well-formed POSTs, even if one message
 *        fails to process — a non-200 makes Meta retry the whole batch
 *        and duplicate replies. Statuses/delivery receipts are ignored.
 *
 * Sending + dry-run behaviour lives in src/lib/whatsapp.ts.
 */

import { handleInteractiveReply, handleTextMessage } from "@/lib/whatsapp";
import { alreadySeen, verifyMetaSignature } from "@/lib/webhook-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const expected = process.env.WHATSAPP_VERIFY_TOKEN;
  if (!expected) {
    return new Response("WHATSAPP_VERIFY_TOKEN is not set on the server", {
      status: 500,
    });
  }
  const url = new URL(req.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  if (mode === "subscribe" && token === expected && challenge) {
    return new Response(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }
  return new Response("Forbidden", { status: 403 });
}

// --- Minimal shapes of the Meta webhook payload (only what we read). ------

type WhatsAppMessage = {
  from?: string;
  id?: string;
  type?: string;
  text?: { body?: string };
  interactive?: {
    type?: string;
    button_reply?: { id?: string; title?: string };
    list_reply?: { id?: string; title?: string; description?: string };
  };
};

type WebhookBody = {
  entry?: Array<{
    changes?: Array<{
      value?: {
        messages?: WhatsAppMessage[];
      };
    }>;
  }>;
};

async function processMessage(message: WhatsAppMessage): Promise<void> {
  const from = message.from;
  if (!from) return;

  if (message.type === "text") {
    await handleTextMessage(from, message.text?.body);
    return;
  }

  if (message.type === "interactive") {
    const reply =
      message.interactive?.button_reply ?? message.interactive?.list_reply;
    if (reply?.id) {
      await handleInteractiveReply(from, reply.id, reply.title);
      return;
    }
  }

  console.log(
    `[whatsapp] ignoring message type "${message.type ?? "unknown"}" from ${from}`,
  );
}

export async function POST(req: Request) {
  const raw = await req.text();
  const check = verifyMetaSignature(raw, req.headers.get("x-hub-signature-256"));
  if (!check.ok) return check.response;

  let body: WebhookBody;
  try {
    body = JSON.parse(raw) as WebhookBody;
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const message of change.value?.messages ?? []) {
        if (message.id && alreadySeen(message.id)) {
          console.log(`[whatsapp] skipping duplicate message ${message.id}`);
          continue;
        }
        try {
          await processMessage(message);
        } catch (err) {
          console.error("[whatsapp] failed to process a message:", err);
        }
      }
    }
  }

  return new Response("EVENT_RECEIVED", { status: 200 });
}
