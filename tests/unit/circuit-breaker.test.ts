import { describe, expect, it } from "vitest";
import {
  ProviderCircuitBreaker,
  ProviderCircuitOpenError,
} from "@/server/extraction/circuit-breaker";
import { ModelNotConfiguredError } from "@/server/providers/types";

describe("provider circuit breaker", () => {
  it("opens after repeated failures and allows a later recovery attempt", async () => {
    let now = 0;
    let attempts = 0;
    const breaker = new ProviderCircuitBreaker(2, 100, () => now);
    const fail = async () => {
      attempts += 1;
      throw new Error("Synthetic outage.");
    };

    await expect(breaker.execute(fail)).rejects.toThrow("Synthetic outage.");
    await expect(breaker.execute(fail)).rejects.toThrow("Synthetic outage.");
    await expect(breaker.execute(fail)).rejects.toBeInstanceOf(
      ProviderCircuitOpenError,
    );
    expect(attempts).toBe(2);

    now = 101;
    await expect(breaker.execute(async () => "available")).resolves.toBe(
      "available",
    );
  });

  it("does not treat an unconfigured provider as a transient outage", async () => {
    let now = 0;
    const breaker = new ProviderCircuitBreaker(1, 100, () => now);

    await expect(
      breaker.execute(async () => {
        throw new ModelNotConfiguredError();
      }),
    ).rejects.toBeInstanceOf(ModelNotConfiguredError);
    now = 101;
    await expect(breaker.execute(async () => "available")).resolves.toBe(
      "available",
    );
  });
});
