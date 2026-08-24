/**
 * A small in-memory token bucket, keyed by client IP.
 *
 * **Be honest about what this is.** It is per-instance: a serverless deployment runs many
 * instances, so the effective limit is this one multiplied by however many are warm. It
 * exists to stop one client hammering an endpoint from one place, not to enforce a quota.
 * A real quota needs shared state, and shared state is a dependency these endpoints do not
 * otherwise have.
 *
 * The endpoints it guards are read-only and unauthenticated, so the worst case it prevents
 * is wasted compute rather than a security failure — which is what makes a best-effort
 * limiter the proportionate answer rather than a cop-out.
 */
export interface RateLimitResult {
  readonly allowed: boolean;
  readonly remaining: number;
  /** Seconds until the bucket refills enough for one more request. */
  readonly retryAfter: number;
}

interface Bucket {
  tokens: number;
  updated: number;
}

export class RateLimiter {
  readonly #buckets = new Map<string, Bucket>();

  constructor(
    private readonly capacity: number,
    private readonly refillPerSecond: number,
  ) {}

  check(key: string, now = Date.now()): RateLimitResult {
    this.sweep(now);

    const bucket = this.#buckets.get(key) ?? { tokens: this.capacity, updated: now };
    const elapsed = (now - bucket.updated) / 1000;
    bucket.tokens = Math.min(this.capacity, bucket.tokens + elapsed * this.refillPerSecond);
    bucket.updated = now;

    if (bucket.tokens < 1) {
      this.#buckets.set(key, bucket);
      return {
        allowed: false,
        remaining: 0,
        retryAfter: Math.ceil((1 - bucket.tokens) / this.refillPerSecond),
      };
    }

    bucket.tokens -= 1;
    this.#buckets.set(key, bucket);
    return { allowed: true, remaining: Math.floor(bucket.tokens), retryAfter: 0 };
  }

  /** Drop buckets that have fully refilled, so the map cannot grow without bound. */
  private sweep(now: number): void {
    if (this.#buckets.size < 1000) return;
    const full = (this.capacity / this.refillPerSecond) * 1000;
    for (const [key, bucket] of this.#buckets) {
      if (now - bucket.updated > full) this.#buckets.delete(key);
    }
  }
}

/**
 * The client's address, as far as it can be known behind a proxy.
 *
 * `x-forwarded-for` is client-controlled unless a trusted proxy sets it, and on Vercel it
 * is set by the platform. Falling back to a single shared key means an unknown client is
 * rate-limited together with every other unknown client, which is the safe direction.
 */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first !== undefined && first !== "" ? first : (request.headers.get("x-real-ip") ?? "unknown");
}

export function rateLimitResponse(result: RateLimitResult): Response {
  return new Response(
    JSON.stringify({
      error: "rate_limited",
      message:
        "Too many requests from this address. This limit is per server instance and " +
        "best-effort; it exists to stop one client hammering a read-only endpoint.",
      retry_after_seconds: result.retryAfter,
    }),
    {
      status: 429,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "retry-after": String(result.retryAfter),
      },
    },
  );
}
