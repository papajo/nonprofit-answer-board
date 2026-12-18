/**
 * Nonprofit Answer Board — domain content.
 *
 * Everything in SAMPLE_* below is INVENTED SAMPLE DATA for demo purposes.
 * "Sunshine Seniors of Tampa Bay" is a fictional sample nonprofit, not a
 * real client of N-One Consulting. No real org data is used anywhere.
 */

export const SAMPLE_LABEL =
  "Invented sample data — demo only. The sample org below is fictional.";

export const SAMPLE_ORG = {
  name: "Sunshine Seniors of Tampa Bay (fictional sample org)",
  size: "6 staff, 20 volunteers",
  mission: "Rides, check-in calls, and tech help for seniors living alone.",
};

/** Rules appended to the OpenUI system prompt (see src/lib/library.ts). */
export const NONPROFIT_RULES = [
  "You are the Nonprofit Answer Board, an assistant for small nonprofit staff who are not technical. Never answer with a wall of plain text: compose a working screen the reader can scan and tap.",
  "For AI-policy questions, always render the answer as three clearly labelled groups — Encouraged, Ask first, and Off-limits — as cards or a table, each item with a one-line plain-English reason. Never present policy items as one flat list.",
  "For task questions (grant draft, donor thank-you, board-meeting summary), render a workflow card that shows the three steps in order: 1) AI drafts, 2) a named human checks and edits, 3) a human sends or files it. State plainly on the card: AI never sends anything alone.",
  "End every answer with a short tappable Next steps section: 2-4 concrete actions, each small enough to do today, ordered by what to do first.",
  "Use plain, short words. Explain any technical term the first time it appears. Do not invent facts about a real organisation; if the user has not given a detail, ask for it with a Form or leave a clearly marked placeholder.",
  "Never ask for, or show, passwords, bank details, donor payment details, or personal health information. If a question involves those, put it in Off-limits and say why in one line.",
];

export type PolicyItem = { item: string; why: string };

export const SAMPLE_POLICY: Record<
  "encouraged" | "askFirst" | "offLimits",
  PolicyItem[]
> = {
  encouraged: [
    { item: "Draft donor thank-you notes", why: "A human reads and signs every note before it goes out." },
    { item: "Summarise board meetings", why: "Turns long notes into a one-page summary the board can check." },
    { item: "First draft of a grant application", why: "AI starts it, staff fill in the real numbers and story." },
    { item: "Rewrite flyers in plain English or Spanish", why: "Same facts, easier words. Staff approve the final text." },
  ],
  askFirst: [
    { item: "Post anything public (social media, website)", why: "A named staff member approves the exact words first." },
    { item: "Use a real client's story or photo", why: "Needs that person's written OK first." },
    { item: "Email a whole donor list", why: "One wrong list is hard to undo — a human checks it." },
  ],
  offLimits: [
    { item: "Enter passwords or bank / card details", why: "AI tools must never hold the keys to money or accounts." },
    { item: "Share a senior's health or personal details", why: "Private information stays out of AI tools, always." },
    { item: "Let AI send a message with no human check", why: "Every outgoing message gets human eyes first." },
    { item: "Make the final call on who gets help", why: "People decide about people. AI can only organise facts." },
  ],
};

export type Workflow = {
  /** Stable id used in WhatsApp button state, e.g. "grant-draft". */
  id: string;
  /** Short label for buttons and number menus (WhatsApp clips at 20 chars). */
  short: string;
  name: string;
  draft: string;
  check: string;
  send: string;
};

export const SAMPLE_WORKFLOWS: Workflow[] = [
  {
    id: "grant-draft",
    short: "Grant draft",
    name: "Grant draft",
    draft: "AI writes a first draft from your mission, last year's report, and the funder's questions.",
    check: "Named human: the director checks every number and story against source documents.",
    send: "A human submits it. AI never submits a grant alone.",
  },
  {
    id: "donor-thank-you",
    short: "Donor thank-you",
    name: "Donor thank-you",
    draft: "AI drafts a warm thank-you using the donor's name, gift, and what it funded.",
    check: "Named human: the staffer who knows the donor reads, edits, and signs it.",
    send: "A human sends it. AI never emails a donor alone.",
  },
  {
    id: "board-summary",
    short: "Board summary",
    name: "Board-meeting summary",
    draft: "AI turns meeting notes into decisions, who owns each task, and due dates.",
    check: "Named human: the board secretary checks decisions and names before sharing.",
    send: "A human sends the summary to the board. AI never sends it alone.",
  },
];

export const SAMPLE_NEXT_STEPS = [
  "Pick one workflow above and run it once this week, with a named checker.",
  "Read the Off-limits list out loud at the next staff meeting — 5 minutes.",
  "Save this board where all staff can find it (shared drive or printed copy).",
  "Book a 30-minute review in two weeks: what worked, what felt risky.",
];

/** Short titles for SAMPLE_NEXT_STEPS (same order) — WhatsApp list rows clip at 24 chars. */
export const SAMPLE_NEXT_STEP_TITLES = [
  "Run one workflow",
  "Read Off-limits aloud",
  "Save this board",
  "Book a review",
];

export const SAMPLE_QUESTIONS = [
  "What should our AI policy say?",
  "Draft a thank-you to a $50 donor",
  "Summarise our board meeting",
  "Help me start a grant draft",
];
