/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { createMockScenario } from "../fixtures/mock-scenarios";
import { ProviderCircuitBreaker } from "@/server/extraction/circuit-breaker";
import { runExtraction } from "@/server/extraction/run-extraction";
import type { ExtractionInput } from "@/server/extraction/types";
import { safetyData } from "@/server/safety/seed-data";

const sampleCount = 20;

function percentile(values: number[], percentileValue: number): number {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.ceil(sorted.length * percentileValue) - 1];
}

describe("NFR-02 slow_provider latency harness", () => {
  it("reports first-progress and completion p50/p95 across concurrent runs", async () => {
    const samples = await Promise.all(
      Array.from({ length: sampleCount }, async (_, index) => {
        const { vision } = createMockScenario("slow_provider");
        const input: ExtractionInput = {
          image: Uint8Array.from([0xff, 0xd8, 0xff, index]),
          mimeType: "image/jpeg",
        };
        const startedAt = performance.now();
        let firstProgressMs: number | null = null;

        await runExtraction(input, {
          provider: vision,
          safetyData,
          requestId: `nfr02-${index}`,
          logger: { info: () => undefined },
          onProgress: () => {
            firstProgressMs ??= performance.now() - startedAt;
          },
          circuitBreaker: new ProviderCircuitBreaker(),
        });

        return {
          firstProgressMs: firstProgressMs ?? Number.POSITIVE_INFINITY,
          completionMs: performance.now() - startedAt,
        };
      }),
    );
    const firstProgress = samples.map((sample) => sample.firstProgressMs);
    const completion = samples.map((sample) => sample.completionMs);
    const report = {
      scenario: "slow_provider",
      sampleCount,
      firstProgressMs: {
        p50: percentile(firstProgress, 0.5),
        p95: percentile(firstProgress, 0.95),
      },
      completionMs: {
        p50: percentile(completion, 0.5),
        p95: percentile(completion, 0.95),
      },
    };

    console.info(`NFR-02 latency report: ${JSON.stringify(report)}`);
    expect(report.firstProgressMs.p95).toBeLessThan(2000);
    expect(report.completionMs.p95).toBeLessThan(180_000);
  }, 20_000);
});
