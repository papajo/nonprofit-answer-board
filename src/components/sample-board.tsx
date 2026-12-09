"use client";

/**
 * Static, interactive sample of a Nonprofit Answer Board answer.
 *
 * This page needs NO API key: it shows exactly the kind of working screen
 * the live app renders when a nonprofit asks "What should our AI policy
 * say?" — policy cards, workflow cards, and tappable next steps.
 * All content is INVENTED SAMPLE DATA (see src/lib/nonprofit.ts).
 */
import { useState } from "react";

import {
  SAMPLE_LABEL,
  SAMPLE_NEXT_STEPS,
  SAMPLE_ORG,
  SAMPLE_POLICY,
  SAMPLE_QUESTIONS,
  SAMPLE_WORKFLOWS,
} from "@/lib/nonprofit";

const GROUPS = [
  { key: "encouraged", title: "Encouraged", color: "#1d7a3a", bg: "#eaf6ee" },
  { key: "askFirst", title: "Ask first", color: "#9a6a00", bg: "#fdf3d7" },
  { key: "offLimits", title: "Off-limits", color: "#b3261e", bg: "#fdecea" },
] as const;

export default function SampleBoard() {
  const [done, setDone] = useState<boolean[]>(
    () => SAMPLE_NEXT_STEPS.map(() => false),
  );
  const [question, setQuestion] = useState(SAMPLE_QUESTIONS[0]);

  return (
    <main
      style={{
        fontFamily: "system-ui, sans-serif",
        maxWidth: 980,
        margin: "0 auto",
        padding: "24px 16px 64px",
        color: "#1a1a1a",
      }}
    >
      <p style={{ fontSize: 13, letterSpacing: 1, textTransform: "uppercase", color: "#666" }}>
        Nonprofit Answer Board · sample answer screen
      </p>
      <h1 style={{ fontSize: 30, margin: "4px 0 8px" }}>
        Ask a question. Get a working screen — not a wall of text.
      </h1>
      <div
        role="note"
        style={{
          background: "#fff8e1",
          border: "1px solid #e0c36a",
          borderRadius: 10,
          padding: "10px 14px",
          fontWeight: 600,
        }}
      >
        {SAMPLE_LABEL}
      </div>
      <p style={{ color: "#444" }}>
        Sample org: <strong>{SAMPLE_ORG.name}</strong> — {SAMPLE_ORG.size}.{" "}
        {SAMPLE_ORG.mission}
      </p>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "16px 0 8px" }}>
        {SAMPLE_QUESTIONS.map((q) => (
          <button
            key={q}
            onClick={() => setQuestion(q)}
            style={{
              padding: "8px 14px",
              borderRadius: 999,
              border: "1px solid #bbb",
              background: q === question ? "#1a1a1a" : "#fff",
              color: q === question ? "#fff" : "#1a1a1a",
              cursor: "pointer",
              fontSize: 14,
            }}
          >
            {q}
          </button>
        ))}
      </div>
      <p style={{ color: "#555", fontSize: 14 }}>
        You asked: <em>“{question}”</em> — in the live app the model renders a
        fresh screen like the one below. This sample shows the policy answer.
      </p>

      <h2 style={{ marginTop: 28 }}>Your AI policy, sorted</h2>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: 14,
        }}
      >
        {GROUPS.map((g) => (
          <section
            key={g.key}
            style={{ background: g.bg, borderRadius: 12, padding: 16 }}
          >
            <h3 style={{ color: g.color, margin: "0 0 10px" }}>{g.title}</h3>
            {SAMPLE_POLICY[g.key].map((p) => (
              <div
                key={p.item}
                style={{
                  background: "#fff",
                  borderRadius: 8,
                  padding: "10px 12px",
                  marginBottom: 8,
                }}
              >
                <strong style={{ fontSize: 15 }}>{p.item}</strong>
                <div style={{ color: "#555", fontSize: 13, marginTop: 2 }}>{p.why}</div>
              </div>
            ))}
          </section>
        ))}
      </div>

      <h2 style={{ marginTop: 32 }}>The 3 starter workflows</h2>
      <p style={{ color: "#444", marginTop: 4 }}>
        One rule for all three: <strong>AI drafts, a named human checks, AI never sends alone.</strong>
      </p>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: 14,
        }}
      >
        {SAMPLE_WORKFLOWS.map((w) => (
          <section
            key={w.name}
            style={{ border: "1px solid #ddd", borderRadius: 12, padding: 16 }}
          >
            <h3 style={{ margin: "0 0 10px" }}>{w.name}</h3>
            <ol style={{ margin: 0, paddingLeft: 18, lineHeight: 1.55, fontSize: 14 }}>
              <li><strong>AI drafts:</strong> {w.draft}</li>
              <li><strong>Human checks:</strong> {w.check}</li>
              <li><strong>Human sends:</strong> {w.send}</li>
            </ol>
          </section>
        ))}
      </div>

      <h2 style={{ marginTop: 32 }}>Next steps — tap when done</h2>
      <div style={{ display: "grid", gap: 8 }}>
        {SAMPLE_NEXT_STEPS.map((step, i) => (
          <button
            key={step}
            onClick={() =>
              setDone((d) => d.map((v, j) => (j === i ? !v : v)))
            }
            style={{
              textAlign: "left",
              padding: "12px 14px",
              borderRadius: 10,
              border: "1px solid #bbb",
              background: done[i] ? "#eaf6ee" : "#fff",
              textDecoration: done[i] ? "line-through" : "none",
              cursor: "pointer",
              fontSize: 15,
            }}
          >
            {done[i] ? "✓ " : "○ "} {step}
          </button>
        ))}
      </div>

      <p style={{ color: "#777", fontSize: 13, marginTop: 32 }}>
        {SAMPLE_LABEL} Built with OpenUI for the Burn The Chat Buildathon —
        the live version of this board is the chat on the home page (needs a
        free OpenUI API key, see README).
      </p>
    </main>
  );
}
