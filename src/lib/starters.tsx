// One mark for both themes: the mascot reads on light and dark surfaces.
export const OPENUI_LOGO = "/openui-logo.svg";

// No icon: starters show the default lightbulb.
// Each starter asks for a working screen, not a text answer — that is the
// whole point of the Nonprofit Answer Board.
export const STARTERS = [
  {
    displayText: "What should our AI policy say?",
    prompt:
      "Show our nonprofit AI policy as three card groups — Encouraged, Ask first, and Off-limits — covering drafting, summarising, public posts, client stories, passwords, bank details, and personal information. Give each item a one-line plain-English reason, then finish with tappable next steps.",
  },
  {
    displayText: "Start a grant draft — safely",
    prompt:
      "Show the grant-draft workflow as a card with three steps: AI drafts from our mission and the funder's questions, a named human checks every number and story, and a human submits it. State that AI never submits alone. Ask me for the funder's name and deadline with a short Form, then show tappable next steps.",
  },
  {
    displayText: "Thank a donor, the safe way",
    prompt:
      "Show the donor thank-you workflow as a card: AI drafts a warm thank-you, a named human who knows the donor reads and signs it, and a human sends it — AI never emails a donor alone. Then draft a sample thank-you for a fictional $50 donor, clearly labelled as a sample, and finish with tappable next steps.",
  },
  {
    displayText: "Summarise our board meeting",
    prompt:
      "Show the board-meeting summary workflow as a card: AI turns notes into decisions, task owners, and due dates; the board secretary checks them; a human sends the summary. Use a clearly labelled fictional sample set of meeting notes so I can see the format, render the summary as a table, and finish with tappable next steps.",
  },
];
