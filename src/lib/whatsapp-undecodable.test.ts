import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The real decodeReplyId never throws (it returns the raw string as the action id),
// so force the failure path that handleInteractiveReply guards against.
vi.mock("@openuidev/channels/whatsapp", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@openuidev/channels/whatsapp")>()),
  decodeReplyId: () => {
    throw new Error("undecodable");
  },
}));

import { handleInteractiveReply } from "./whatsapp";

beforeEach(() => {
  vi.stubEnv("WHATSAPP_ACCESS_TOKEN", "");
  vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", "");
  vi.stubEnv("WHATSAPP_DRY_RUN_LOG", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("handleInteractiveReply with an undecodable reply id", () => {
  it("warns and falls back to re-sending the full board", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await handleInteractiveReply("15550003333", "garbage", "Whatever");

    expect(warn).toHaveBeenCalledWith(expect.stringContaining("undecodable reply id"));
    const sent = log.mock.calls
      .map((c) => String(c[0]))
      .filter((l) => l.startsWith("[whatsapp:dry-run]"));
    expect(sent.length).toBeGreaterThan(0);
    expect(sent.some((l) => l.includes("You picked"))).toBe(false);
  });
});
