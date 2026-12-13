/**
 * WhatsApp proof-of-concept for the Nonprofit Answer Board.
 *
 * Proves, with no model call and no API key, that the SAME kind of OpenUI Lang
 * program the web app's model writes can be compiled by @openuidev/channels
 * into native WhatsApp Cloud API interactive message payloads.
 *
 * Chain in this script:
 *   1. buildSystemPrompt()  -> the WhatsApp system prompt a live bot would
 *      give the model (saved to whatsapp-system-prompt.txt).
 *   2. SAMPLE_PROGRAM       -> a fixed, hand-written OpenUI Lang program that
 *      stands in for the model's answer (content reused from
 *      src/lib/nonprofit.ts; the sample org is INVENTED and labelled so).
 *   3. createEngine(whatsappChannel).renderState(program)
 *                           -> WaMessage[] Cloud API payloads.
 *   4. engine.applyAction() -> simulates one button tap: the same program is
 *      re-rendered with new state, NO model call, producing a new message.
 *
 * Output: whatsapp-payload.json (send-ready payloads with messaging_product
 * and a placeholder `to` added, exactly as a live transport would send them).
 *
 * Run: node scripts/whatsapp-proof.mjs
 */

import { createEngine } from "@openuidev/channels";
import {
  whatsappChannel,
  buildSystemPrompt,
  decodeReplyId,
} from "@openuidev/channels/whatsapp";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");

// ---------------------------------------------------------------------------
// 1. The WhatsApp system prompt (what a live bot sends the model).
//    Extra rules are the nonprofit house rules from src/lib/nonprofit.ts
//    (NONPROFIT_RULES), shortened for this proof.
// ---------------------------------------------------------------------------
const systemPrompt = buildSystemPrompt(undefined, [
  "You are the Nonprofit Answer Board, an assistant for small nonprofit staff who are not technical.",
  "For AI-policy questions, always answer with three clearly labelled groups: Encouraged, Ask first, and Off-limits, each item with a one-line plain-English reason.",
  "For task questions, show the workflow steps in order: 1) AI drafts, 2) a named human checks and edits, 3) a human sends or files it. State plainly: AI never sends anything alone.",
  "Never ask for, or show, passwords, bank details, donor payment details, or personal health information.",
]);
writeFileSync(join(rootDir, "whatsapp-system-prompt.txt"), systemPrompt);
console.log(`System prompt built: ${systemPrompt.length} chars`);

// ---------------------------------------------------------------------------
// 2. Fixed sample program — stands in for the model's OpenUI Lang answer to
//    "What should our AI policy say?" Content is the invented sample data
//    from src/lib/nonprofit.ts (Sunshine Seniors of Tampa Bay, fictional).
// ---------------------------------------------------------------------------
const SAMPLE_PROGRAM = [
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

// ---------------------------------------------------------------------------
// 3. Compile the program to WhatsApp Cloud API payloads.
// ---------------------------------------------------------------------------
const engine = createEngine(whatsappChannel);
const result = await engine.renderState(SAMPLE_PROGRAM);

console.log(`Compiled to ${result.output.length} WhatsApp message(s)`);
console.log(`Fallback text: ${result.text.slice(0, 120)}...`);
console.log(`Action ids: ${Object.keys(result.actionMap).join(", ")}`);

// A live transport adds messaging_product + to and POSTs each payload, in
// order, to https://graph.facebook.com/vXX.X/{phone_number_id}/messages
const sendReady = result.output.map((m) => ({
  messaging_product: "whatsapp",
  to: "<RECIPIENT_PHONE_INTERNATIONAL_FORMAT>",
  ...m,
}));

// ---------------------------------------------------------------------------
// 4. Simulate one tap on the first button: decode the reply id the way a
//    webhook would, then re-render with applyAction — no model call.
// ---------------------------------------------------------------------------
let clickDemo = null;
const firstActionId = Object.keys(result.actionMap)[0];
if (firstActionId) {
  // Find the encoded reply id inside the payloads, as WhatsApp sends it back.
  const buttonMsg = result.output.find(
    (m) => m?.interactive?.action?.buttons?.length,
  );
  const replyId = buttonMsg?.interactive?.action?.buttons?.[0]?.reply?.id;
  let decoded = null;
  if (replyId) {
    try {
      decoded = decodeReplyId(replyId);
    } catch {
      decoded = null;
    }
  }
  const after = await engine.applyAction(
    SAMPLE_PROGRAM,
    result.state,
    firstActionId,
  );
  clickDemo = {
    tappedActionId: firstActionId,
    replyIdSeenInPayload: replyId ?? null,
    decodedReplyId: decoded,
    newState: after.state,
    messagesAfterTap: after.output.map((m) => ({
      messaging_product: "whatsapp",
      to: "<RECIPIENT_PHONE_INTERNATIONAL_FORMAT>",
      ...m,
    })),
  };
  console.log(
    `Tap on "${firstActionId}" re-rendered ${after.output.length} message(s); state is now ${JSON.stringify(after.state)}`,
  );
}

// ---------------------------------------------------------------------------
// 5. Save everything.
// ---------------------------------------------------------------------------
const out = {
  proof: "Nonprofit Answer Board — OpenUI Lang compiled to WhatsApp Cloud API payloads by @openuidev/channels (whatsappChannel). No model call, no API key.",
  sampleData:
    "INVENTED SAMPLE DATA — demo only. 'Sunshine Seniors of Tampa Bay' is a fictional sample org from src/lib/nonprofit.ts. No real org data.",
  systemPromptChars: systemPrompt.length,
  program: SAMPLE_PROGRAM,
  fallbackText: result.text,
  actionMap: Object.keys(result.actionMap),
  messages: sendReady,
  clickDemo,
};
writeFileSync(
  join(rootDir, "whatsapp-payload.json"),
  JSON.stringify(out, null, 2),
);
console.log("Saved whatsapp-payload.json");
