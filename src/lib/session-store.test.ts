import { describe, expect, it } from "vitest";

import { MemorySessionStore } from "./session-store";

const session = (n: number) => ({ program: `p${n}`, state: { n } });

describe("MemorySessionStore", () => {
  it("returns a stored session until its TTL passes", () => {
    let now = 0;
    const store = new MemorySessionStore(1000, 10, () => now);
    store.set("a", session(1));
    now = 999;
    expect(store.get("a")).toEqual(session(1));
    now = 1000;
    expect(store.get("a")).toBeUndefined();
    expect(store.size).toBe(0);
  });

  it("refreshes the TTL when a session is set again", () => {
    let now = 0;
    const store = new MemorySessionStore(1000, 10, () => now);
    store.set("a", session(1));
    now = 800;
    store.set("a", session(2));
    now = 1500;
    expect(store.get("a")).toEqual(session(2));
  });

  it("evicts the stalest entries beyond the max size", () => {
    const store = new MemorySessionStore(1000, 2, () => 0);
    store.set("a", session(1));
    store.set("b", session(2));
    store.set("c", session(3));
    expect(store.size).toBe(2);
    expect(store.get("a")).toBeUndefined();
    expect(store.get("c")).toEqual(session(3));
  });

  it("drops expired entries when writing", () => {
    let now = 0;
    const store = new MemorySessionStore(1000, 10, () => now);
    store.set("a", session(1));
    now = 2000;
    store.set("b", session(2));
    expect(store.size).toBe(1);
  });
});
