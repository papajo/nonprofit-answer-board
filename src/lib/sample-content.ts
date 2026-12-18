/**
 * The WhatsApp sample answer, built from src/lib/nonprofit.ts so the content
 * is edited in ONE place. Three renderings of the same data:
 *   - buildSampleProgram()  OpenUI Lang for the Meta route (compiled by
 *                           @openuidev/channels) and scripts/whatsapp-proof.mjs
 *   - boardText()/menuText() plain text for the Twilio Sandbox route
 *   - workflowCardText()    the three-step card shown when a workflow is picked
 * No imports besides ./nonprofit, so the proof script can bundle this file.
 */

import {
  SAMPLE_NEXT_STEPS,
  SAMPLE_NEXT_STEP_TITLES,
  SAMPLE_ORG,
  SAMPLE_POLICY,
  SAMPLE_WORKFLOWS,
  type PolicyItem,
  type Workflow,
} from "./nonprofit";

export const SAMPLE_QUESTION = "What should our AI policy say?";
const DEMO_NOTE = "Invented sample data — demo only";
const NEVER_ALONE = "AI drafts, a named human checks, a human sends. AI never sends anything alone.";

const ORG_SHORT = SAMPLE_ORG.name.replace(/\s*\(.*\)\s*$/, "");
const GROUPS = [
  { key: "encouraged", title: "*Encouraged* — safe to do today" },
  { key: "askFirst", title: "*Ask first* — a named person approves" },
  { key: "offLimits", title: "*Off-limits* — never in AI tools" },
] as const;

const stripDot = (s: string) => s.replace(/\.$/, "");
const bullet = (p: PolicyItem) => `• ${p.item} — ${p.why}`;
const q = (s: string) => JSON.stringify(s);

/** Fixed OpenUI Lang program standing in for the model's answer. */
export function buildSampleProgram(): string {
  const groupLines = GROUPS.map(
    (g, i) =>
      `g${i} = Markdown(${q([g.title, ...SAMPLE_POLICY[g.key].map(bullet)].join("\n"))})`,
  );
  const buttons = SAMPLE_WORKFLOWS.map(
    (w) => `Button(${q(w.short)}, Action([@Set($workflow, ${q(w.id)})]))`,
  ).join(", ");
  const options = SAMPLE_NEXT_STEPS.map(
    (step, i) =>
      `Option(${q(`step-${i + 1}`)}, ${q(SAMPLE_NEXT_STEP_TITLES[i] ?? `Step ${i + 1}`)}, ${q(step)})`,
  ).join(", ");
  return [
    `root = Root([head, intro, facts, ${GROUPS.map((_, i) => `g${i}`).join(", ")}, pick, next])`,
    '$workflow = ""',
    '$nextStep = ""',
    `head = Header(${q(`AI policy — ${ORG_SHORT}`)})`,
    `intro = Text(${q(`${DEMO_NOTE}; this sample org is fictional. You asked: *${SAMPLE_QUESTION}*`)})`,
    `facts = Fields([Field("Org", ${q(SAMPLE_ORG.name)}), Field("Team", ${q(SAMPLE_ORG.size)}), Field("Work", ${q(stripDot(SAMPLE_ORG.mission))})])`,
    ...groupLines,
    `pick = Card(${q(`*Pick a starter workflow*\n${NEVER_ALONE}`)}, [${buttons}], ${q(DEMO_NOTE)})`,
    `next = Select("Next steps", $nextStep, "What will you do next?", [${options}])`,
  ].join("\n");
}

/** Which workflow a button state value (e.g. "grant-draft") names. */
export function workflowById(id: unknown): Workflow | undefined {
  return SAMPLE_WORKFLOWS.find((w) => w.id === id);
}

/** The three-step card sent when a workflow is picked (plain WhatsApp text). */
export function workflowCardText(w: Workflow): string {
  return [
    `*${w.name}* — three steps`,
    "",
    `1. *AI drafts:* ${w.draft}`,
    `2. *A named human checks:* ${w.check}`,
    `3. *A human sends:* ${w.send}`,
    "",
    "AI never sends anything alone.",
  ].join("\n");
}

/** Twilio: the sample policy board as one text message. */
export function boardText(): string {
  return [
    `*AI policy — ${ORG_SHORT}*`,
    "",
    `${DEMO_NOTE}; this sample org is fictional. You asked: *${SAMPLE_QUESTION}*`,
    "",
    `*Org:* ${SAMPLE_ORG.name}`,
    `*Team:* ${SAMPLE_ORG.size}`,
    `*Work:* ${stripDot(SAMPLE_ORG.mission)}`,
    ...GROUPS.flatMap((g) => ["", g.title, ...SAMPLE_POLICY[g.key].map(bullet)]),
  ].join("\n");
}

/** Twilio: numbered workflow menu + next steps (stand-in for the Meta cards). */
export function menuText(): string {
  return [
    "*Pick a starter workflow*",
    NEVER_ALONE,
    "",
    "Reply with a number:",
    ...SAMPLE_WORKFLOWS.map((w, i) => `${i + 1} — ${w.short}`),
    "",
    "*Next steps*",
    ...SAMPLE_NEXT_STEPS.map((s, i) => `• ${SAMPLE_NEXT_STEP_TITLES[i] ?? ""} — ${s}`),
    "",
    DEMO_NOTE,
  ].join("\n");
}

/** Twilio: "1".."N" → the workflow it picks. */
export function workflowByDigit(text: string): Workflow | undefined {
  return /^\d+$/.test(text) ? SAMPLE_WORKFLOWS[Number(text) - 1] : undefined;
}
