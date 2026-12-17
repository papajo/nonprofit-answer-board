/**
 * Best-effort per-IP rate limit. State lives in this server instance's memory, so on serverless
 * hosting each instance counts separately and counts reset on cold start. It slows abuse; it is
 * not an exact quota.
 */
const hits = new Map<string, number[]>();
const MAX_KEYS = 10_000;

export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (
    req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || forwarded || "unknown"
  );
}

/** Returns a 429 Response when `req`'s IP is over `limit` requests per `windowMs`, else null. */
export function rateLimit(
  req: Request,
  bucket: string,
  limit: number,
  windowMs = 60_000,
): Response | null {
  const now = Date.now();
  const key = `${bucket}:${clientIp(req)}`;
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    const retryAfter = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
    return Response.json(
      {
        error: {
          message: `You're sending requests too quickly. Please wait ${retryAfter} seconds and try again.`,
        },
      },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > MAX_KEYS) {
    for (const [k, times] of hits) {
      if (!times.some((t) => now - t < windowMs)) hits.delete(k);
    }
    if (hits.size > MAX_KEYS) hits.clear();
  }
  return null;
}
