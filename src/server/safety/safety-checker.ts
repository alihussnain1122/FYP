import { normalizeMedicineName } from "../voting/prediction-comparator";
import { isRecord } from "../extraction/types";
import type {
  SafetyResult,
  SafetyWarning,
  VotedMedicine,
} from "../extraction/types";

export type ReviewStatus = "pending_clinical_review" | "reviewed";
export type Severity = "low" | "medium" | "high";

export interface MedicineReferenceEntry {
  brand_name: string;
  active_ingredient: string;
  strength: string | null;
}

export interface InteractionRule {
  ingredient_a: string;
  ingredient_b: string;
  severity: Severity;
  message_ur: string;
  message_en: string;
}

export type PlausibilityPredicate =
  | {
      field: "quantity" | "frequency" | "strength";
      operator: "number_gt" | "number_lt";
      value: number;
    }
  | {
      field: "quantity" | "frequency" | "strength";
      operator: "string_not_in";
      value: string[];
    }
  | {
      field: "duration_days";
      operator: "number_gt" | "number_lt";
      value: number;
    };

export interface PlausibilityRule {
  predicate: PlausibilityPredicate;
  severity: Severity;
  message_ur: string;
  message_en: string;
}

export interface SafetyData {
  reference: {
    status: ReviewStatus;
    entries: MedicineReferenceEntry[];
  };
  interactions: {
    status: ReviewStatus;
    entries: InteractionRule[];
  };
  rules: {
    status: ReviewStatus;
    duplicate_ingredient: {
      severity: Severity;
      message_ur: string;
      message_en: string;
    } | null;
    plausibility: PlausibilityRule[];
  };
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[]) {
  return (
    Object.keys(value).length === keys.length &&
    Object.keys(value).every((key) => keys.includes(key))
  );
}

function isSeverity(value: unknown): value is Severity {
  return value === "low" || value === "medium" || value === "high";
}

function isReviewStatus(value: unknown): value is ReviewStatus {
  return value === "pending_clinical_review" || value === "reviewed";
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 500;
}

function parseReferenceEntry(value: unknown): MedicineReferenceEntry {
  if (
    !isRecord(value) ||
    !exactKeys(value, ["brand_name", "active_ingredient", "strength"]) ||
    !isText(value.brand_name) ||
    !isText(value.active_ingredient) ||
    (value.strength !== null && !isText(value.strength))
  ) {
    throw new Error("Safety reference data contains an invalid entry.");
  }
  return {
    brand_name: value.brand_name,
    active_ingredient: value.active_ingredient,
    strength: value.strength,
  };
}

function parseInteractionRule(value: unknown): InteractionRule {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      "ingredient_a",
      "ingredient_b",
      "severity",
      "message_ur",
      "message_en",
    ]) ||
    !isText(value.ingredient_a) ||
    !isText(value.ingredient_b) ||
    !isSeverity(value.severity) ||
    !isText(value.message_ur) ||
    !isText(value.message_en)
  ) {
    throw new Error("Safety interaction data contains an invalid entry.");
  }
  return {
    ingredient_a: value.ingredient_a,
    ingredient_b: value.ingredient_b,
    severity: value.severity,
    message_ur: value.message_ur,
    message_en: value.message_en,
  };
}

function parsePlausibilityPredicate(value: unknown): PlausibilityPredicate {
  if (!isRecord(value)) {
    throw new Error("A plausibility rule predicate is invalid.");
  }
  if (
    (value.field === "quantity" ||
      value.field === "frequency" ||
      value.field === "strength" ||
      value.field === "duration_days") &&
    (value.operator === "number_gt" || value.operator === "number_lt") &&
    typeof value.value === "number" &&
    Number.isFinite(value.value) &&
    exactKeys(value, ["field", "operator", "value"])
  ) {
    return {
      field: value.field,
      operator: value.operator,
      value: value.value,
    };
  }
  if (
    (value.field === "quantity" ||
      value.field === "frequency" ||
      value.field === "strength") &&
    value.operator === "string_not_in" &&
    Array.isArray(value.value) &&
    value.value.every(isText) &&
    exactKeys(value, ["field", "operator", "value"])
  ) {
    return {
      field: value.field,
      operator: value.operator,
      value: value.value,
    };
  }
  throw new Error("A plausibility rule predicate is invalid.");
}

function parsePlausibilityRule(value: unknown): PlausibilityRule {
  if (
    !isRecord(value) ||
    !exactKeys(value, ["predicate", "severity", "message_ur", "message_en"]) ||
    !isSeverity(value.severity) ||
    !isText(value.message_ur) ||
    !isText(value.message_en)
  ) {
    throw new Error("Safety plausibility data contains an invalid entry.");
  }
  return {
    predicate: parsePlausibilityPredicate(value.predicate),
    severity: value.severity,
    message_ur: value.message_ur,
    message_en: value.message_en,
  };
}

function parseDuplicateRule(
  value: unknown,
): SafetyData["rules"]["duplicate_ingredient"] {
  if (value === null) return null;
  if (
    !isRecord(value) ||
    !exactKeys(value, ["severity", "message_ur", "message_en"]) ||
    !isSeverity(value.severity) ||
    !isText(value.message_ur) ||
    !isText(value.message_en)
  ) {
    throw new Error("Safety duplicate-ingredient rule is invalid.");
  }
  return {
    severity: value.severity,
    message_ur: value.message_ur,
    message_en: value.message_en,
  };
}

function isReviewed(data: SafetyData): SafetyResult["reason"] | null {
  if (
    data.reference.status !== "reviewed" ||
    data.reference.entries.length === 0
  ) {
    return "reference_data_pending";
  }
  if (
    data.interactions.status !== "reviewed" ||
    data.interactions.entries.length === 0
  ) {
    return "interaction_data_pending";
  }
  if (
    data.rules.status !== "reviewed" ||
    data.rules.duplicate_ingredient === null ||
    data.rules.plausibility.length === 0
  ) {
    return "rules_pending";
  }
  return null;
}

function normalizeIngredient(value: string): string {
  return normalizeMedicineName(value);
}

function numericValue(
  field: PlausibilityPredicate["field"],
  medicine: VotedMedicine,
): number | null {
  const raw = medicine[field];
  if (typeof raw === "number") return raw;
  if (typeof raw !== "string") return null;
  const normalized = raw.replace(/[٠-٩۰-۹]/g, (digit) =>
    "٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹".includes(digit)
      ? String("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹".indexOf(digit) % 10)
      : digit,
  );
  const parsed = Number(normalized.trim());
  return Number.isFinite(parsed) ? parsed : null;
}

function matchesRule(
  medicine: VotedMedicine,
  predicate: PlausibilityPredicate,
): boolean {
  const value = medicine[predicate.field];
  if (value === null) return false;
  if (
    predicate.operator === "number_gt" ||
    predicate.operator === "number_lt"
  ) {
    const number = numericValue(predicate.field, medicine);
    if (number === null) return false;
    return predicate.operator === "number_gt"
      ? number > predicate.value
      : number < predicate.value;
  }
  return (
    typeof value === "string" &&
    Array.isArray(predicate.value) &&
    !predicate.value.includes(value.trim().toLocaleLowerCase("en"))
  );
}

function warning(
  warningType: SafetyWarning["warning_type"],
  severity: Severity,
  messageUr: string,
  messageEn: string,
): SafetyWarning {
  return {
    warning_type: warningType,
    severity,
    message_ur: messageUr,
    message_en: messageEn,
    user_acknowledged: false,
  };
}

export class SafetyChecker {
  checkPrescription(
    medicines: readonly VotedMedicine[],
    data: SafetyData,
  ): SafetyResult {
    if (medicines.length === 0) {
      return { status: "not_checked", warnings: [], reason: "no_medicines" };
    }
    const pendingReason = isReviewed(data);
    if (pendingReason) {
      return { status: "not_checked", warnings: [], reason: pendingReason };
    }

    const referenceByBrand = new Map(
      data.reference.entries.map((entry) => [
        normalizeMedicineName(entry.brand_name),
        entry,
      ]),
    );
    const resolved = medicines.map((medicine) => ({
      medicine,
      reference:
        medicine.brand_name === null
          ? undefined
          : referenceByBrand.get(normalizeMedicineName(medicine.brand_name)),
    }));
    if (resolved.some((item) => item.reference === undefined)) {
      return {
        status: "not_checked",
        warnings: [],
        reason: "medicine_not_in_reference",
      };
    }
    const warnings: SafetyWarning[] = [];

    for (let left = 0; left < resolved.length; left += 1) {
      for (let right = left + 1; right < resolved.length; right += 1) {
        const leftIngredient = resolved[left].reference?.active_ingredient;
        const rightIngredient = resolved[right].reference?.active_ingredient;
        if (
          leftIngredient &&
          rightIngredient &&
          normalizeIngredient(leftIngredient) ===
            normalizeIngredient(rightIngredient)
        ) {
          const rule = data.rules.duplicate_ingredient;
          if (rule) {
            warnings.push(
              warning(
                "duplicate_ingredient",
                rule.severity,
                rule.message_ur,
                rule.message_en,
              ),
            );
          }
        }

        if (!leftIngredient || !rightIngredient) continue;
        const interaction = data.interactions.entries.find((entry) => {
          const pair = [
            normalizeIngredient(entry.ingredient_a),
            normalizeIngredient(entry.ingredient_b),
          ].sort();
          return (
            pair[0] ===
              [
                normalizeIngredient(leftIngredient),
                normalizeIngredient(rightIngredient),
              ].sort()[0] &&
            pair[1] ===
              [
                normalizeIngredient(leftIngredient),
                normalizeIngredient(rightIngredient),
              ].sort()[1]
          );
        });
        if (interaction) {
          warnings.push(
            warning(
              "interaction",
              interaction.severity,
              interaction.message_ur,
              interaction.message_en,
            ),
          );
        }
      }
    }

    for (const { medicine } of resolved) {
      for (const rule of data.rules.plausibility) {
        if (matchesRule(medicine, rule.predicate)) {
          warnings.push(
            warning(
              "implausible_dose",
              rule.severity,
              rule.message_ur,
              rule.message_en,
            ),
          );
        }
      }
    }

    return { status: "checked", warnings };
  }
}

export function parseSafetyData(
  reference: unknown,
  interactions: unknown,
  rules: unknown,
): SafetyData {
  if (
    !isRecord(reference) ||
    !isRecord(interactions) ||
    !isRecord(rules) ||
    !exactKeys(reference, ["status", "entries"]) ||
    !exactKeys(interactions, ["status", "entries"]) ||
    !exactKeys(rules, ["status", "duplicate_ingredient", "plausibility"]) ||
    !isReviewStatus(reference.status) ||
    !isReviewStatus(interactions.status) ||
    !isReviewStatus(rules.status)
  ) {
    throw new Error("Safety data files have an invalid structure.");
  }
  if (
    !Array.isArray(reference.entries) ||
    !Array.isArray(interactions.entries) ||
    !Array.isArray(rules.plausibility)
  ) {
    throw new Error("Safety data files have an invalid structure.");
  }

  return {
    reference: {
      status: reference.status,
      entries: reference.entries.map(parseReferenceEntry),
    },
    interactions: {
      status: interactions.status,
      entries: interactions.entries.map(parseInteractionRule),
    },
    rules: {
      status: rules.status,
      duplicate_ingredient: parseDuplicateRule(rules.duplicate_ingredient),
      plausibility: rules.plausibility.map(parsePlausibilityRule),
    },
  };
}
