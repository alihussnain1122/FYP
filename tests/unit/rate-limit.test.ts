import { afterEach, describe, expect, it } from "vitest";
import {
  getClientAddress,
  InMemoryRateLimiter,
  resetRateLimiterForTests,
  setRateLimiterForTests,
  consumeRateLimit,
  type RateLimitResult,
} from "@/server/http/rate-limit";

afterEach(() => {
  resetRateLimiterForTests();
});

describe("TEST-RATE-LIMIT-01: in-memory rate limiter", () => {
  it("allows the configured request count, then resets after the window", () => {
    const limiter = new InMemoryRateLimiter(2, 1_000);

    expect(limiter.consume("client", 0)).toEqual({
      allowed: true,
      retryAfterSeconds: 0,
    });
    expect(limiter.consume("client", 1)).toEqual({
      allowed: true,
      retryAfterSeconds: 0,
    });
    expect(limiter.consume("client", 2)).toEqual({
      allowed: false,
      retryAfterSeconds: 1,
    });
    expect(limiter.consume("client", 1_000)).toEqual({
      allowed: true,
      retryAfterSeconds: 0,
    });
  });

  it("rejects new keys while at bucket capacity without evicting active keys", () => {
    const limiter = new InMemoryRateLimiter(1, 1_000, 1);

    expect(limiter.consume("first", 0).allowed).toBe(true);
    expect(limiter.consume("second", 0)).toEqual({
      allowed: false,
      retryAfterSeconds: 1,
    });
    expect(limiter.consume("first", 1).allowed).toBe(false);
  });

  it("allows a RateLimiter implementation to be selected behind the interface", () => {
    const consumed: string[] = [];
    const customLimiter = {
      consume(key: string): RateLimitResult {
        consumed.push(key);
        return { allowed: true, retryAfterSeconds: 0 };
      },
    };
    setRateLimiterForTests(customLimiter);

    expect(consumeRateLimit("profile-data")).toEqual({
      allowed: true,
      retryAfterSeconds: 0,
    });
    expect(consumed).toHaveLength(1);
    expect(consumed[0]).not.toBe("profile-data");
  });
});

describe("client address extraction", () => {
  it("uses the first forwarded address and falls back to unknown", () => {
    expect(
      getClientAddress(
        new Request("https://rehbar.example", {
          headers: { "x-forwarded-for": "192.0.2.10, 192.0.2.11" },
        }),
      ),
    ).toBe("192.0.2.10");
    expect(getClientAddress(new Request("https://rehbar.example"))).toBe(
      "unknown",
    );
  });
});
