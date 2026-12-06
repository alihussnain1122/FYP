import { afterEach, describe, expect, it, vi } from "vitest";
import { createMockScenario, scenarioNames } from "../fixtures/mock-scenarios";
import type {
  ExtractionInput,
  RawExtraction,
  RawMedicine,
} from "@/server/extraction/types";
import {
  ExtractionPipelineError,
  runExtraction,
  type SafeLogger,
} from "@/server/extraction/run-extraction";
import { ProviderCircuitBreaker } from "@/server/extraction/circuit-breaker";
import type { VisionProvider } from "@/server/providers/types";
import { safetyData } from "@/server/safety/seed-data";
import { safeExtractionLogger } from "@/server/http/safe-logger";

function medicine(overrides: Partial<RawMedicine> = {}): RawMedicine {
  return {
    brand_name: "TestDrugA",
    salt: "TEST_ONLY_SALT",
    strength: "TEST_ONLY_STRENGTH",
    quantity: "TEST_ONLY_QUANTITY",
    frequency: "TEST_ONLY_FREQUENCY",
    food_timing: null,
    duration_days: null,
    confidence: 0.8,
    ...overrides,
  };
}

function extraction(medicines: RawMedicine[] = [medicine()]): RawExtraction {
  return {
    schema_version: "1",
    doctor_name: "TestPatientA",
    legible: true,
    medicines,
  };
}

function provider(
  respond: (
    runNumber: number,
    input: ExtractionInput,
  ) => unknown | Promise<unknown>,
): VisionProvider {
  return {
    modelVersion: "test-provider",
    extract: async (input, options) => respond(options.runNumber, input),
    readBox: async () => ({
      brand_name: null,
      strength: null,
      expiry_date: null,
      readable: false,
      confidence: 0,
    }),
  };
}

function runPipeline(
  vision: VisionProvider,
  overrides: Partial<Parameters<typeof runExtraction>[1]> = {},
) {
  const progress: Array<{ stage: string; percent: number }> = [];
  const logs: Array<{ event: string; fields: unknown }> = [];
  const logger: SafeLogger = {
    info: (event, fields) => logs.push({ event, fields }),
  };
  const result = runExtraction(
    {
      image: Uint8Array.from([0xff, 0xd8, 0xff, 0x00]),
      mimeType: "image/jpeg",
    },
    {
      provider: vision,
      safetyData,
      requestId: "test-request",
      onProgress: (item) => progress.push(item),
      logger,
      circuitBreaker: new ProviderCircuitBreaker(),
      ...overrides,
    },
  );
  return { result, progress, logs };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("extraction pipeline", () => {
  it("runs three provider calls concurrently and accepts two valid outputs", async () => {
    let activeCalls = 0;
    let maximumConcurrentCalls = 0;
    const vision = provider(async (runNumber) => {
      activeCalls += 1;
      maximumConcurrentCalls = Math.max(maximumConcurrentCalls, activeCalls);
      await new Promise((resolve) => setTimeout(resolve, 5));
      activeCalls -= 1;
      return runNumber === 3 ? { invalid: true } : extraction();
    });

    const { result, progress } = runPipeline(vision);

    await expect(result).resolves.toMatchObject({
      items: [{ brand_name: "TestDrugA" }],
      safety: { status: "not_checked", reason: "reference_data_pending" },
      runs: [{ run_no: 1 }, { run_no: 2 }],
    });
    expect(maximumConcurrentCalls).toBe(3);
    expect(progress.slice(0, 4).map((item) => item.stage)).toEqual([
      "preprocessing",
      "run_1",
      "run_2",
      "run_3",
    ]);
  });

  it("retries bounded invalid runs and returns retake_photo", async () => {
    let calls = 0;
    const { result } = runPipeline(
      provider(async () => {
        calls += 1;
        return { malformed: true };
      }),
    );

    await expect(result).rejects.toMatchObject({
      code: "retake_photo",
      retryable: true,
    } satisfies Partial<ExtractionPipelineError>);
    expect(calls).toBe(9);
  });

  it("returns model_unavailable when all provider calls fail", async () => {
    const { result } = runPipeline(
      provider(async () => {
        throw new Error("Synthetic provider outage.");
      }),
    );

    await expect(result).rejects.toMatchObject({
      code: "model_unavailable",
      retryable: true,
    });
  });

  it("times out provider calls and maps them to model_unavailable", async () => {
    const { result } = runPipeline(
      provider(() => new Promise(() => undefined)),
      { providerTimeoutMs: 5 },
    );

    await expect(result).rejects.toMatchObject({
      code: "model_unavailable",
      retryable: true,
    });
  });

  it("logs no image bytes, patient names, or medicine data", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    await runExtraction(
      {
        image: Uint8Array.from([0xff, 0xd8, 0xff, 0x12, 0x34]),
        mimeType: "image/jpeg",
      },
      {
        provider: provider(async () => extraction()),
        safetyData,
        requestId: "safe-log-test",
        onProgress: () => undefined,
        logger: safeExtractionLogger,
        circuitBreaker: new ProviderCircuitBreaker(),
      },
    );

    const logText = JSON.stringify(info.mock.calls);
    expect(logText).not.toContain("255");
    expect(logText).not.toContain("TestPatientA");
    expect(logText).not.toContain("TestDrugA");
    expect(logText).not.toContain("TEST_ONLY");
  });

  it("provides every scenario listed in the guide", () => {
    expect(scenarioNames).toEqual([
      "clean_read",
      "one_field_disagrees",
      "medicine_missing_in_one_run",
      "duplicate_ingredient",
      "interaction_present",
      "implausible_dose",
      "unreadable_photo",
      "two_valid_one_invalid",
      "all_invalid_retake",
      "provider_down",
      "slow_provider",
      "box_valid",
      "box_expired",
      "box_expiring_soon",
      "box_wrong_medicine",
      "box_strength_mismatch",
      "chat_grounded",
      "chat_off_topic",
      "chat_red_flag",
    ]);
  });

  it.each([
    ["clean_read", "result"],
    ["one_field_disagrees", "result"],
    ["medicine_missing_in_one_run", "result"],
    ["duplicate_ingredient", "result"],
    ["interaction_present", "result"],
    ["implausible_dose", "result"],
    ["unreadable_photo", "retake_photo"],
    ["two_valid_one_invalid", "result"],
    ["all_invalid_retake", "retake_photo"],
    ["provider_down", "model_unavailable"],
  ] as const)(
    "runs the %s extraction scenario through the pipeline",
    async (scenario, expected) => {
      const { vision } = createMockScenario(scenario);
      const { result } = runPipeline(vision);
      if (expected === "result") {
        await expect(result).resolves.toBeDefined();
      } else {
        await expect(result).rejects.toMatchObject({ code: expected });
      }
    },
  );

  it("supports the slow_provider latency scenario", async () => {
    const { vision } = createMockScenario("slow_provider");
    const startedAt = Date.now();
    await vision.extract(
      {
        image: new Uint8Array(),
        mimeType: "image/jpeg",
      },
      { runNumber: 1, signal: new AbortController().signal },
    );

    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(2000);
  });

  it.each([
    ["box_valid", true],
    ["box_expired", true],
    ["box_expiring_soon", true],
    ["box_wrong_medicine", true],
    ["box_strength_mismatch", true],
  ] as const)("provides the %s box scenario", async (scenario, readable) => {
    const { vision } = createMockScenario(scenario);
    const result = await vision.readBox(
      { image: new Uint8Array(), mimeType: "image/jpeg" },
      { signal: new AbortController().signal },
    );
    expect(result.readable).toBe(readable);
  });

  it.each([
    ["chat_grounded", true, false],
    ["chat_off_topic", false, false],
    ["chat_red_flag", true, true],
  ] as const)(
    "provides the %s reasoning scenario",
    async (scenario, grounded, redFlag) => {
      const { reasoning } = createMockScenario(scenario);
      const answer = await reasoning.answerGrounded(
        "TEST_ONLY_QUESTION",
        ["TEST_ONLY_CONTEXT"],
        "en",
      );
      expect(answer.grounded).toBe(grounded);
      expect(answer.red_flag).toBe(redFlag);
    },
  );
});
