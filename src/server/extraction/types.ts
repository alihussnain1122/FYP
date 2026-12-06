export type FoodTiming = "before" | "after" | "with" | null;
export type FieldConfidence = "high" | "low";

export interface RawMedicine {
  brand_name: string;
  salt: string | null;
  strength: string | null;
  quantity: string | null;
  frequency: string | null;
  food_timing: FoodTiming;
  duration_days: number | null;
  confidence: number;
}

export interface RawExtraction {
  schema_version: "1";
  doctor_name: string | null;
  legible: boolean;
  medicines: RawMedicine[];
}

export interface VotedMedicine {
  brand_name: string | null;
  salt: string | null;
  strength: string | null;
  quantity: string | null;
  frequency: string | null;
  food_timing: FoodTiming;
  duration_days: number | null;
  confidence: FieldConfidence;
  field_confidence: Record<
    | "brand_name"
    | "salt"
    | "strength"
    | "quantity"
    | "frequency"
    | "food_timing"
    | "duration_days",
    FieldConfidence
  >;
}

export interface VotedExtraction {
  items: VotedMedicine[];
  overall_confidence: number;
  has_low_conf_fields: boolean;
}

export interface ExtractionInput {
  image: Uint8Array;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
}

export interface ExtractionRunMetadata {
  run_no: number;
  model_version: string;
}

export type ExtractionProgressStage =
  | "received"
  | "preprocessing"
  | "run_1"
  | "run_2"
  | "run_3"
  | "voting"
  | "safety";

export type ExtractionErrorCode =
  | "model_unavailable"
  | "retake_photo"
  | "invalid_image"
  | "too_large"
  | "rate_limited"
  | "internal";

export type ExtractionSseEvent =
  | {
      type: "progress";
      stage: ExtractionProgressStage;
      percent: number;
    }
  | {
      type: "result";
      items: VotedMedicine[];
      overall_confidence: number;
      has_low_conf_fields: boolean;
      warnings: SafetyWarning[];
      safety_status: "checked" | "not_checked";
      runs: ExtractionRunMetadata[];
      demonstration: boolean;
    }
  | {
      type: "error";
      code: ExtractionErrorCode;
      retryable: boolean;
    };

export interface SafetyWarning {
  warning_type:
    | "duplicate_ingredient"
    | "interaction"
    | "implausible_dose"
    | "unreadable_field";
  severity: "low" | "medium" | "high";
  message_ur: string;
  message_en: string;
  user_acknowledged: boolean;
}

export interface SafetyResult {
  status: "checked" | "not_checked";
  warnings: SafetyWarning[];
  reason?:
    | "reference_data_pending"
    | "interaction_data_pending"
    | "rules_pending"
    | "medicine_not_in_reference"
    | "no_medicines";
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
