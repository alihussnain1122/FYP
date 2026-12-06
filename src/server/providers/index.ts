import { CustomVisionProvider } from "./custom";
import { CustomReasoningProvider } from "./custom";
import { MockReasoningProvider, MockVisionProvider } from "./mock";
import type { ReasoningProvider, VisionProvider } from "./types";

export type ModelProviderMode = "mock" | "custom";

export function getModelProviderMode(
  environment: NodeJS.ProcessEnv = process.env,
): ModelProviderMode {
  const configured = environment.MODEL_PROVIDER;
  if (configured === "mock" || configured === "custom") return configured;
  return environment.NODE_ENV === "production" ? "custom" : "mock";
}

export function createVisionProvider(
  environment: NodeJS.ProcessEnv = process.env,
): VisionProvider {
  return getModelProviderMode(environment) === "mock"
    ? new MockVisionProvider()
    : new CustomVisionProvider(environment);
}

export function createReasoningProvider(
  environment: NodeJS.ProcessEnv = process.env,
): ReasoningProvider {
  return getModelProviderMode(environment) === "mock"
    ? new MockReasoningProvider()
    : new CustomReasoningProvider(environment);
}
