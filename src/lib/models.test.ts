import { afterEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_MODEL, resolveRequestedModel } from "./models";

afterEach(() => vi.unstubAllEnvs());

describe("resolveRequestedModel", () => {
  it("falls back to the default model when none is requested", () => {
    expect(resolveRequestedModel(undefined)).toBe(DEFAULT_MODEL);
    expect(resolveRequestedModel(null)).toBe(DEFAULT_MODEL);
    expect(resolveRequestedModel("")).toBe(DEFAULT_MODEL);
  });

  it("accepts known models and rejects unknown or non-string ones", () => {
    expect(resolveRequestedModel("openai/gpt-6.2-sol")).toBe("openai/gpt-6.2-sol");
    expect(resolveRequestedModel("nope/not-a-model")).toBeNull();
    expect(resolveRequestedModel(42)).toBeNull();
  });

  it("allows only free models when PUBLIC_DEMO=true", () => {
    vi.stubEnv("PUBLIC_DEMO", "true");
    expect(resolveRequestedModel("google/gemini-4-neon-free")).toBe("google/gemini-4-neon-free");
    expect(resolveRequestedModel("openai/gpt-6.2-sol")).toBeNull();
  });
});
