import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { handleInteractiveReply, handleTextMessage } from "./whatsapp";

type Payload = { to: string; type: string; text?: { body: string }; interactive?: unknown };

let logSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubEnv("WHATSAPP_ACCESS_TOKEN", "");
  vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", "");
  vi.stubEnv("WHATSAPP_DRY_RUN_LOG", "");
  vi.stubGlobal("fetch", vi.fn());
  logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Payloads the dry-run sender logged, in order. */
function sent(): Payload[] {
  return logSpy.mock.calls
    .map((call: unknown[]) => String(call[0]))
    .filter((line: string) => line.startsWith("[whatsapp:dry-run]"))
    .map((line: string) => JSON.parse(line.slice(line.indexOf("{"))) as Payload);
}

/** The reply id of the first button in the first interactive button message. */
function firstButtonReplyId(messages: Payload[]): string {
  for (const m of messages) {
    const buttons = (m.interactive as { action?: { buttons?: { reply: { id: string } }[] } })
      ?.action?.buttons;
    if (buttons?.length) return buttons[0].reply.id;
  }
  throw new Error("no button found in the sample board");
}

describe("handleTextMessage (dry run)", () => {
  it("logs the sample board instead of calling the Graph API", async () => {
    await handleTextMessage("15550001111");
    const messages = sent();
    expect(messages.length).toBeGreaterThan(0);
    expect(messages.every((m) => m.to === "15550001111")).toBe(true);
    expect(messages.some((m) => m.type === "interactive")).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("handleInteractiveReply (dry run)", () => {
  it("confirms a decodable tap and re-sends only the interactive cards", async () => {
    await handleTextMessage("15550002222");
    const replyId = firstButtonReplyId(sent());
    logSpy.mockClear();

    await handleInteractiveReply("15550002222", replyId, "Grant draft");
    const messages = sent();
    expect(messages[0].type).toBe("text");
    expect(messages[0].text?.body).toContain("Grant draft");
    expect(messages.slice(1).length).toBeGreaterThan(0);
    expect(messages.slice(1).every((m) => m.type === "interactive")).toBe(true);
  });
});
