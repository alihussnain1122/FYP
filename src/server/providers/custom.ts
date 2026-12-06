import {
  ModelNotConfiguredError,
  type GroundedAnswer,
  type RawBoxRead,
  type ReasoningProvider,
  type VisionProvider,
} from "./types";
import type { ExtractionInput, SafetyWarning } from "../extraction/types";

export class CustomVisionProvider implements VisionProvider {
  readonly modelVersion = "custom-unconfigured";
  private readonly modelUrl: string | undefined;
  private readonly modelApiKey: string | undefined;

  constructor(environment: NodeJS.ProcessEnv = process.env) {
    this.modelUrl = environment.CUSTOM_MODEL_URL;
    this.modelApiKey = environment.CUSTOM_MODEL_API_KEY;
  }

  async extract(
    _input: ExtractionInput,
    _options: { runNumber: number; signal: AbortSignal },
  ): Promise<unknown> {
    void this.modelUrl;
    void this.modelApiKey;
    throw new ModelNotConfiguredError();
  }

  async readBox(
    _input: ExtractionInput,
    _options: { signal: AbortSignal },
  ): Promise<RawBoxRead> {
    throw new ModelNotConfiguredError();
  }
}

export class CustomReasoningProvider implements ReasoningProvider {
  private readonly modelUrl: string | undefined;
  private readonly modelApiKey: string | undefined;

  constructor(environment: NodeJS.ProcessEnv = process.env) {
    this.modelUrl = environment.CUSTOM_MODEL_URL;
    this.modelApiKey = environment.CUSTOM_MODEL_API_KEY;
  }

  async answerGrounded(
    _question: string,
    _context: readonly string[],
    _language: "ur" | "en",
  ): Promise<GroundedAnswer> {
    void this.modelUrl;
    void this.modelApiKey;
    throw new ModelNotConfiguredError();
  }

  async transliterateUrdu(_text: string): Promise<string> {
    throw new ModelNotConfiguredError();
  }

  async reviewSafety(_medicines: readonly unknown[]): Promise<SafetyWarning[]> {
    throw new ModelNotConfiguredError();
  }
}
