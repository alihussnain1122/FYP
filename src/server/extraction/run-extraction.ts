import { ModelNotConfiguredError } from "../providers/types";
import type { VisionProvider } from "../providers/types";
import { parseRawExtraction } from "./contract";
import { ProviderCircuitBreaker } from "./circuit-breaker";
import { PredictionComparator } from "../voting/prediction-comparator";
import { SafetyChecker, type SafetyData } from "../safety/safety-checker";
import type {
  ExtractionInput,
  ExtractionProgressStage,
  ExtractionRunMetadata,
  SafetyResult,
  VotedExtraction,
} from "./types";

export interface SafeLogger {
  info(event: string, fields: { requestId: string; code?: string }): void;
}

export interface ExtractionProgress {
  stage: ExtractionProgressStage;
  percent: number;
}

export interface ExtractionPipelineResult extends VotedExtraction {
  safety: SafetyResult;
  runs: ExtractionRunMetadata[];
}

export class ExtractionPipelineError extends Error {
  constructor(
    readonly code: "model_unavailable" | "retake_photo",
    readonly retryable: boolean,
  ) {
    super(code);
    this.name = "ExtractionPipelineError";
  }
}

export class ProviderTimeoutError extends Error {
  constructor() {
    super("The model provider call timed out.");
    this.name = "ProviderTimeoutError";
  }
}

const providerCircuitBreaker = new ProviderCircuitBreaker();
const providerTimeoutMs = 15_000;
const maximumRetries = 2;

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

async function runOne(
  provider: VisionProvider,
  input: ExtractionInput,
  runNumber: number,
  breaker: ProviderCircuitBreaker,
  timeoutMs: number,
): Promise<{
  runNumber: number;
  extraction: NonNullable<ReturnType<typeof parseRawExtraction>>;
} | null> {
  const controller = new AbortController();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const raw = await breaker.execute(
      () =>
        new Promise<unknown>((resolve, reject) => {
          timeout = setTimeout(() => {
            controller.abort();
            reject(new ProviderTimeoutError());
          }, timeoutMs);
          void provider
            .extract(input, {
              runNumber,
              signal: controller.signal,
            })
            .then(resolve, reject);
        }),
    );
    const parsed = parseRawExtraction(raw);
    return parsed?.legible ? { runNumber, extraction: parsed } : null;
  } catch (error) {
    if (error instanceof ModelNotConfiguredError) throw error;
    if (error instanceof ProviderTimeoutError || isAbortError(error)) {
      throw new ProviderTimeoutError();
    }
    throw error;
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

export async function runExtraction(
  input: ExtractionInput,
  options: {
    provider: VisionProvider;
    safetyData: SafetyData;
    requestId: string;
    onProgress: (progress: ExtractionProgress) => void;
    logger: SafeLogger;
    providerTimeoutMs?: number;
    maxRetries?: number;
    circuitBreaker?: ProviderCircuitBreaker;
  },
): Promise<ExtractionPipelineResult> {
  options.logger.info("extraction_started", { requestId: options.requestId });
  options.onProgress({ stage: "preprocessing", percent: 20 });

  const breaker = options.circuitBreaker ?? providerCircuitBreaker;
  const timeoutMs = options.providerTimeoutMs ?? providerTimeoutMs;
  const retries = options.maxRetries ?? maximumRetries;
  let successfulRuns: Exclude<Awaited<ReturnType<typeof runOne>>, null>[] = [];
  let lastErrors: unknown[] = [];
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const results = await Promise.allSettled(
      [1, 2, 3].map((runNumber) => {
        options.onProgress({
          stage: `run_${runNumber}` as ExtractionProgressStage,
          percent: Math.round(25 + ((attempt * 3 + runNumber) / 9) * 40),
        });
        return runOne(options.provider, input, runNumber, breaker, timeoutMs);
      }),
    );
    const providerErrors = results
      .filter(
        (result): result is PromiseRejectedResult =>
          result.status === "rejected",
      )
      .map((result) => result.reason);
    const configurationError = providerErrors.find(
      (error) => error instanceof ModelNotConfiguredError,
    );
    if (configurationError) {
      options.logger.info("provider_unavailable", {
        requestId: options.requestId,
        code: "model_not_configured",
      });
      throw new ExtractionPipelineError("model_unavailable", true);
    }

    successfulRuns = results.flatMap((result) =>
      result.status === "fulfilled" && result.value ? [result.value] : [],
    );
    lastErrors = providerErrors;
    if (successfulRuns.length >= 2) break;

    if (successfulRuns.length === 0 && providerErrors.length === 3) {
      options.logger.info("provider_unavailable", {
        requestId: options.requestId,
        code: "provider_calls_failed",
      });
      throw new ExtractionPipelineError("model_unavailable", true);
    }
  }

  if (successfulRuns.length < 2) {
    options.logger.info("extraction_rejected", {
      requestId: options.requestId,
      code:
        lastErrors.length > 0
          ? "provider_or_response_invalid"
          : "too_few_valid_runs",
    });
    throw new ExtractionPipelineError("retake_photo", true);
  }

  options.onProgress({ stage: "voting", percent: 72 });
  const voted = new PredictionComparator().compare(
    successfulRuns.map((run) => run.extraction),
  );
  options.onProgress({ stage: "safety", percent: 88 });
  const safety = new SafetyChecker().checkPrescription(
    voted.items,
    options.safetyData,
  );
  options.logger.info("extraction_completed", { requestId: options.requestId });

  return {
    ...voted,
    safety,
    runs: successfulRuns.map((run) => ({
      run_no: run.runNumber,
      model_version: options.provider.modelVersion,
    })),
  };
}

export function isDemonstrationMode(
  environment: NodeJS.ProcessEnv = process.env,
): boolean {
  return (
    environment.NODE_ENV === "production" &&
    environment.MODEL_PROVIDER === "mock"
  );
}
