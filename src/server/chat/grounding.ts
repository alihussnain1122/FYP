import { normalizeMedicineName } from "@/server/voting/prediction-comparator";
import type { GroundedAnswer } from "@/server/providers/types";
import {
  containsRedFlagPhrase,
  requestsDiagnosisOrNewMedicine,
} from "@/lib/chat/red-flag-matcher";

export interface GroundingContextItem {
  item_id: string;
  medicine_name: string;
  strength: string | null;
  quantity: string | null;
  frequency: string | null;
  food_timing: "before" | "after" | "with" | null;
  duration_days: number | null;
}

export interface GroundedChatResult {
  answer: string;
  used_item_ids: string[];
  red_flag: boolean;
}

export function isGroundedAnswer(value: unknown): value is GroundedAnswer {
  return (
    typeof value === "object" &&
    value !== null &&
    "answer" in value &&
    typeof value.answer === "string" &&
    "grounded" in value &&
    typeof value.grounded === "boolean" &&
    "red_flag" in value &&
    typeof value.red_flag === "boolean" &&
    "fallback" in value &&
    typeof value.fallback === "boolean" &&
    "used_item_ids" in value &&
    Array.isArray(value.used_item_ids) &&
    value.used_item_ids.every((id) => typeof id === "string") &&
    "mentioned_medicine_names" in value &&
    Array.isArray(value.mentioned_medicine_names) &&
    value.mentioned_medicine_names.every((name) => typeof name === "string")
  );
}

export function fixedChatFallback(language: "ur" | "en"): string {
  return language === "ur"
    ? "میں صرف آپ کے محفوظ نسخوں کے بارے میں جواب دے سکتا ہوں۔"
    : "I can only answer about your saved prescriptions.";
}

export function evaluateGroundedAnswer(
  question: string,
  context: readonly GroundingContextItem[],
  response: GroundedAnswer,
  language: "ur" | "en",
): GroundedChatResult {
  const redFlag = containsRedFlagPhrase(question);
  const contextIds = new Set(context.map((item) => item.item_id));
  const allowedNames = new Set(
    context.map((item) => normalizeMedicineName(item.medicine_name)),
  );
  const citationsAreValid =
    response.used_item_ids.length > 0 &&
    response.used_item_ids.every((id) => contextIds.has(id));
  const medicineMentionsAreValid = response.mentioned_medicine_names.every(
    (name) => allowedNames.has(normalizeMedicineName(name)),
  );
  const usable =
    !requestsDiagnosisOrNewMedicine(question) &&
    !redFlag &&
    context.length > 0 &&
    response.grounded &&
    !response.fallback &&
    response.answer.trim().length > 0 &&
    response.answer.length <= 3000 &&
    citationsAreValid &&
    medicineMentionsAreValid;

  return {
    answer: usable ? response.answer.trim() : fixedChatFallback(language),
    used_item_ids: usable ? [...new Set(response.used_item_ids)] : [],
    red_flag: redFlag,
  };
}

export function encodeGroundingContext(
  context: readonly GroundingContextItem[],
): string[] {
  return context.map((item) =>
    JSON.stringify({
      item_id: item.item_id,
      medicine_name: item.medicine_name,
      strength: item.strength,
      quantity: item.quantity,
      frequency: item.frequency,
      food_timing: item.food_timing,
      duration_days: item.duration_days,
    }),
  );
}
