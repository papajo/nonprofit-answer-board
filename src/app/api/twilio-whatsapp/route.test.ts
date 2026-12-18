import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

beforeEach(() => {
  // Unset secret outside production: the signature check is skipped.
  vi.stubEnv("TWILIO_AUTH_TOKEN", "");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function post(body: string): Promise<Response> {
  return POST(
    new Request("http://localhost/api/twilio-whatsapp", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    }),
  );
}

function messagesOf(xml: string): string[] {
  return [...xml.matchAll(/<Message>([\s\S]*?)<\/Message>/g)].map((m) => m[1]);
}

describe("Twilio WhatsApp route", () => {
  it.each([
    ["1", "Grant draft"],
    ["2", "Donor thank-you"],
    ["3", "Board-meeting summary"],
  ])("answers %s with that workflow's three-step card plus the menu", async (digit, label) => {
    const res = await post(new URLSearchParams({ Body: digit }).toString());
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/xml");
    const messages = messagesOf(await res.text());
    expect(messages).toHaveLength(2);
    expect(messages[0]).toContain(label);
    expect(messages[0]).toContain("AI drafts");
    expect(messages[0]).toContain("A named human checks");
    expect(messages[0]).toContain("A human sends");
    expect(messages[0]).toContain("AI never sends anything alone");
    expect(messages[0]).not.toContain("Choice saved");
    expect(messages[1]).toContain("Pick a starter workflow");
  });

  it("answers any other text with the board and the menu", async () => {
    const res = await post(new URLSearchParams({ Body: "hello" }).toString());
    const messages = messagesOf(await res.text());
    expect(messages).toHaveLength(2);
    expect(messages[0]).toContain("Sunshine Seniors of Tampa Bay");
    expect(messages[1]).toContain("Reply with a number");
  });

  it("keeps the sample board when live answers are off, even with the key set", async () => {
    vi.stubEnv("THESYS_API_KEY", "sk-test");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const res = await post(new URLSearchParams({ Body: "what about volunteers?" }).toString());
    expect(messagesOf(await res.text())[0]).toContain("Sunshine Seniors of Tampa Bay");
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("apologises, then sends the sample board, when the live model fails", async () => {
    vi.stubEnv("WHATSAPP_LIVE_ANSWERS", "true");
    vi.stubEnv("THESYS_API_KEY", "");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await post(new URLSearchParams({ Body: "what about volunteers?" }).toString());
    const messages = messagesOf(await res.text());
    expect(messages).toHaveLength(3);
    expect(messages[0]).toContain("Sorry");
    expect(messages[0]).not.toMatch(/THESYS|Missing|env/i);
    expect(messages[1]).toContain("Sunshine Seniors of Tampa Bay");
  });

  it("escapes XML special characters in the TwiML", async () => {
    const res = await post(new URLSearchParams({ Body: "hi" }).toString());
    const xml = await res.text();
    // No raw "&", "<" or ">" may appear inside a <Message> body.
    for (const message of messagesOf(xml)) {
      expect(message).not.toMatch(/&(?!amp;|lt;|gt;)/);
      expect(message).not.toMatch(/[<>]/);
    }
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?><Response>')).toBe(true);
  });
});
