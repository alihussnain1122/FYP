import { createVisionProvider } from "./index";
import type { VisionProvider } from "./types";

let provider: VisionProvider | null = null;

export function getVisionProvider(): VisionProvider {
  provider ??= createVisionProvider();
  return provider;
}

export function resetVisionProviderForTests(): void {
  provider = null;
}
