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
import { build } from "esbuild";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");

// ---------------------------------------------------------------------------
// 0. Load the shared content. src/lib/nonprofit.ts (+ src/lib/sample-content.ts,
//    which builds the program from it) are TypeScript, so bundle them on the fly.
//    Edit the content there, never here.
// ---------------------------------------------------------------------------
const bundled = await build({
  entryPoints: [join(rootDir, "src/lib/sample-content.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
});
const content = await import(
  "data:text/javascript;base64," + Buffer.from(bundled.outputFiles[0].text).toString("base64")
);
const nonprofit = await build({
  entryPoints: [join(rootDir, "src/lib/nonprofit.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
});
const { NONPROFIT_RULES } = await import(
  "data:text/javascript;base64," + Buffer.from(nonprofit.outputFiles[0].text).toString("base64")
);

// ---------------------------------------------------------------------------
// 1. The WhatsApp system prompt (what a live bot sends the model) — the same
//    house rules the web app uses (NONPROFIT_RULES).
// ---------------------------------------------------------------------------
const systemPrompt = buildSystemPrompt(undefined, NONPROFIT_RULES);
writeFileSync(join(rootDir, "whatsapp-system-prompt.txt"), systemPrompt);
console.log(`System prompt built: ${systemPrompt.length} chars`);

// ---------------------------------------------------------------------------
// 2. Fixed sample program — stands in for the model's OpenUI Lang answer to
//    "What should our AI policy say?" Built from src/lib/nonprofit.ts
//    (Sunshine Seniors of Tampa Bay, fictional).
// ---------------------------------------------------------------------------
const SAMPLE_PROGRAM = content.buildSampleProgram();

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
