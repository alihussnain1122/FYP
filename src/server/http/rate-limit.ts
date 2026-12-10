import { createHash, randomBytes } from "node:crypto";

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export interface RateLimiter {
  consume(key: string, now?: number): RateLimitResult;
  clear?(): void;
}

export class InMemoryRateLimiter implements RateLimiter {
  private readonly buckets = new Map<string, RateLimitBucket>();

  constructor(
    private readonly maximumRequests = 10,
    private readonly windowMs = 60_000,
    private readonly maximumBuckets = 10_000,
  ) {}

  consume(key: string, now = Date.now()): RateLimitResult {
    for (const [bucketKey, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(bucketKey);
    }

    const current = this.buckets.get(key);
    if (!current || current.resetAt <= now) {
      if (this.buckets.size >= this.maximumBuckets) {
        const earliestReset = Math.min(
          ...[...this.buckets.values()].map((bucket) => bucket.resetAt),
        );
        return {
          allowed: false,
          retryAfterSeconds: Math.max(
            1,
            Math.ceil((earliestReset - now) / 1000),
          ),
        };
      }
      this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
      return { allowed: true, retryAfterSeconds: 0 };
    }

    if (current.count >= this.maximumRequests) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((current.resetAt - now) / 1000),
        ),
      };
    }
    current.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
  }

  clear(): void {
    this.buckets.clear();
  }
}

const limiterSalt = randomBytes(32);
const defaultRateLimiter: RateLimiter = new InMemoryRateLimiter();
let activeRateLimiter = defaultRateLimiter;

export function getClientAddress(request: Request): string {
  const forwarded =
    request.headers.get("x-vercel-forwarded-for") ??
    request.headers.get("x-forwarded-for") ??
    request.headers.get("x-real-ip");
  return forwarded?.split(",")[0]?.trim() || "unknown";
}

export function consumeRateLimit(
  key: string,
  now = Date.now(),
): RateLimitResult {
  const hashedKey = createHash("sha256")
    .update(limiterSalt)
    .update(key)
    .digest("hex");
  return activeRateLimiter.consume(hashedKey, now);
}

export function clearRateLimitsForTests(): void {
  activeRateLimiter.clear?.();
}

export function setRateLimiterForTests(limiter: RateLimiter): void {
  activeRateLimiter = limiter;
}

export function resetRateLimiterForTests(): void {
  activeRateLimiter.clear?.();
  activeRateLimiter = defaultRateLimiter;
}
