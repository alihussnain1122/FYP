import type { RawExtraction } from "../extraction/types";
import {
  ModelNotConfiguredError,
  type GroundedAnswer,
  type RawBoxRead,
  type ReasoningProvider,
  type VisionProvider,
} from "./types";
import type { ExtractionInput } from "../extraction/types";

export type MockVisionResponder = (
  input: ExtractionInput,
  runNumber: number,
) => unknown | Promise<unknown>;
export type MockBoxResponder = (
  input: ExtractionInput,
) => RawBoxRead | Promise<RawBoxRead>;
export type MockReasoningResponder = (
  question: string,
  context: readonly string[],
  language: "ur" | "en",
) => GroundedAnswer | Promise<GroundedAnswer>;

const demonstrationExtraction: RawExtraction = {
  schema_version: "1",
  doctor_name: null,
  legible: true,
  medicines: [],
};

export class MockVisionProvider implements VisionProvider {
  readonly modelVersion = "mock-v1";

  constructor(
    private readonly respond: MockVisionResponder = () =>
      demonstrationExtraction,
    private readonly respondToBox: MockBoxResponder = async () => ({
      brand_name: null,
      strength: null,
      expiry_date: null,
      readable: false,
      confidence: 0,
    }),
  ) {}

  extract(
    input: ExtractionInput,
    options: { runNumber: number; signal: AbortSignal },
  ): Promise<unknown> {
    if (options.signal.aborted) {
      return Promise.reject(new Error("Mock extraction was aborted."));
    }
    return Promise.resolve(this.respond(input, options.runNumber));
  }

  async readBox(
    input: ExtractionInput,
    options: { signal: AbortSignal },
  ): Promise<RawBoxRead> {
    if (options.signal.aborted) {
      throw new Error("Mock box reading was aborted.");
    }
    return this.respondToBox(input);
  }
}

export class MockReasoningProvider implements ReasoningProvider {
  constructor(
    private readonly respond: MockReasoningResponder = (
      _question,
      _context,
      language,
    ) => ({
      answer:
        language === "ur"
          ? "اس سوال کے لیے محفوظ نسخے کی معلومات دستیاب نہیں۔"
          : "No matching saved prescription information is available.",
      grounded: false,
      red_flag: false,
      fallback: true,
      used_item_ids: [],
      mentioned_medicine_names: [],
    }),
    private readonly transliterate?: (text: string) => string,
  ) {}

  async answerGrounded(
    question: string,
    context: readonly string[],
    language: "ur" | "en",
  ): Promise<GroundedAnswer> {
    return this.respond(question, context, language);
  }

  async transliterateUrdu(text: string): Promise<string> {
    if (!this.transliterate) throw new ModelNotConfiguredError();
    return this.transliterate(text);
  }
}
