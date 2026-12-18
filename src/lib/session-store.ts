/**
 * Per-sender WhatsApp render sessions: the OpenUI Lang program last sent and
 * its $state snapshot, so a button tap can re-render without a model call.
 *
 * SessionStore is the seam for production: the in-memory store below is
 * bounded (TTL + max entries) but per-instance and lost on restart/serverless
 * cold start. For a multi-instance deploy implement SessionStore on Redis/DB
 * (GET/SET with EXPIRE) and install it with setSessionStore() — see GO-LIVE.md.
 * Methods may be async so a network-backed store fits without changes.
 */

import type { Snapshot } from "@openuidev/channels";

export type Session = { program: string; state: Snapshot };

export interface SessionStore {
  /** The live session, or undefined when absent or expired. */
  get(id: string): Session | undefined | Promise<Session | undefined>;
  set(id: string, session: Session): void | Promise<void>;
}

export const DEFAULT_SESSION_TTL_MS = 60 * 60 * 1000;
export const DEFAULT_SESSION_MAX = 1000;

export class MemorySessionStore implements SessionStore {
  // Map keeps insertion order; set() re-inserts, so the first key is the stalest.
  private entries = new Map<string, { session: Session; expires: number }>();

  constructor(
    private ttlMs = DEFAULT_SESSION_TTL_MS,
    private maxSize = DEFAULT_SESSION_MAX,
    private now: () => number = Date.now,
  ) {}

  get(id: string): Session | undefined {
    const entry = this.entries.get(id);
    if (!entry) return undefined;
    if (entry.expires <= this.now()) {
      this.entries.delete(id);
      return undefined;
    }
    return entry.session;
  }

  set(id: string, session: Session): void {
    this.entries.delete(id);
    this.entries.set(id, { session, expires: this.now() + this.ttlMs });
    const now = this.now();
    for (const [key, entry] of this.entries) {
      if (entry.expires <= now) this.entries.delete(key);
      else break; // insertion order == expiry order (fixed TTL), so the rest are live
    }
    while (this.entries.size > this.maxSize) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }

  get size(): number {
    return this.entries.size;
  }
}
