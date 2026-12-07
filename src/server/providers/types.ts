import type { ExtractionInput, SafetyWarning } from "../extraction/types";

export interface RawBoxRead {
  brand_name: string | null;
  strength: string | null;
  expiry_date: string | null;
  readable: boolean;
  confidence: number;
}

export interface GroundedAnswer {
  answer: string;
  grounded: boolean;
  red_flag: boolean;
  fallback: boolean;
  used_item_ids: string[];
  mentioned_medicine_names: string[];
}

export interface VisionProvider {
  readonly modelVersion: string;
  extract(
    input: ExtractionInput,
    options: { runNumber: number; signal: AbortSignal },
  ): Promise<unknown>;
  readBox(
    input: ExtractionInput,
    options: { signal: AbortSignal },
  ): Promise<RawBoxRead>;
}

export interface ReasoningProvider {
  answerGrounded(
    question: string,
    context: readonly string[],
    language: "ur" | "en",
  ): Promise<GroundedAnswer>;
  transliterateUrdu(text: string): Promise<string>;
  reviewSafety?(medicines: readonly unknown[]): Promise<SafetyWarning[]>;
}

export class ModelNotConfiguredError extends Error {
  constructor() {
    super("The custom model provider is not configured.");
    this.name = "ModelNotConfiguredError";
  }
}
