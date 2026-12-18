import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SAMPLE_WORKFLOWS } from "./nonprofit";
import { MemorySessionStore } from "./session-store";
import { handleInteractiveReply, handleTextMessage, setSessionStore } from "./whatsapp";
import { generateLiveProgram } from "./whatsapp-live";

vi.mock("./whatsapp-live", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./whatsapp-live")>()),
  generateLiveProgram: vi.fn(),
}));
const mockModel = vi.mocked(generateLiveProgram);

type Payload = { to: string; type: string; text?: { body: string }; interactive?: unknown };

let logSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  mockModel.mockReset();
  setSessionStore(new MemorySessionStore());
  vi.stubEnv("WHATSAPP_LIVE_ANSWERS", "");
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

/** Reply id of the button whose title is `title` in the sent payloads. */
function buttonReplyId(messages: Payload[], title: string): string {
  for (const m of messages) {
    const buttons = (
      m.interactive as { action?: { buttons?: { reply: { id: string; title: string } }[] } }
    )?.action?.buttons;
    const hit = buttons?.find((b) => b.reply.title === title);
    if (hit) return hit.reply.id;
  }
  throw new Error(`no "${title}" button`);
}

describe("workflow cards", () => {
  it.each(SAMPLE_WORKFLOWS.map((w) => [w.short, w] as const))(
    "a tap on %s sends its three-step card, then the menu again",
    async (short, w) => {
      await handleTextMessage("15550004444", "hello");
      const replyId = buttonReplyId(sent(), short);
      logSpy.mockClear();

      await handleInteractiveReply("15550004444", replyId, short);
      const messages = sent();
      const card = messages[0].text?.body ?? "";
      expect(card).toContain(w.draft);
      expect(card).toContain(w.check);
      expect(card).toContain(w.send);
      expect(card).toContain("AI never sends anything alone");
      expect(card).not.toContain("Choice saved");
      expect(messages.slice(1).every((m) => m.type === "interactive")).toBe(true);
      expect(messages.length).toBeGreaterThan(1);

      // The same workflow can be picked again.
      logSpy.mockClear();
      await handleInteractiveReply("15550004444", replyId, short);
      expect(sent()[0].text?.body).toContain(w.draft);
    },
  );
});

describe("live answers", () => {
  const LIVE_PROGRAM = [
    "root = Root([head, body])",
    'head = Header("Volunteer policy")',
    'body = Text("Volunteers can use AI to draft rosters. A human checks every one.")',
  ].join("\n");

  it("is off by default: the model is never called", async () => {
    await handleTextMessage("15550005555", "what about volunteers?");
    expect(mockModel).not.toHaveBeenCalled();
    expect(sent().some((m) => JSON.stringify(m).includes("Sunshine Seniors"))).toBe(true);
  });

  it("sends the compiled model answer when enabled", async () => {
    vi.stubEnv("WHATSAPP_LIVE_ANSWERS", "true");
    mockModel.mockResolvedValue(LIVE_PROGRAM);
    await handleTextMessage("15550005555", "what about volunteers?");
    expect(mockModel).toHaveBeenCalledWith("what about volunteers?");
    const all = JSON.stringify(sent());
    expect(all).toContain("Volunteer policy");
    expect(all).not.toContain("Sunshine Seniors");
  });

  it("apologises and falls back to the sample board when the model fails, hiding the error", async () => {
    vi.stubEnv("WHATSAPP_LIVE_ANSWERS", "true");
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockModel.mockRejectedValue(new Error("429 secret-gateway-detail"));
    await handleTextMessage("15550005555", "what about volunteers?");
    const messages = sent();
    expect(messages[0].text?.body).toContain("Sorry");
    const all = JSON.stringify(messages);
    expect(all).not.toContain("secret-gateway-detail");
    expect(all).not.toContain("429");
    expect(all).toContain("Sunshine Seniors");
    expect(errSpy).toHaveBeenCalled();
  });

  it("falls back when the model answer compiles to nothing", async () => {
    vi.stubEnv("WHATSAPP_LIVE_ANSWERS", "true");
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockModel.mockResolvedValue("not a program at all");
    await handleTextMessage("15550005555", "hi");
    expect(JSON.stringify(sent())).toContain("Sunshine Seniors");
  });
});

describe("sessions", () => {
  it("re-renders from the program when the session has expired", async () => {
    let now = 0;
    setSessionStore(new MemorySessionStore(1000, 10, () => now));
    await handleTextMessage("15550006666", "hello");
    const replyId = buttonReplyId(sent(), "Grant draft");
    logSpy.mockClear();

    now = 5000; // past the TTL
    await handleInteractiveReply("15550006666", replyId, "Grant draft");
    expect(sent()[0].text?.body).toContain(SAMPLE_WORKFLOWS[0].draft);
  });
});
