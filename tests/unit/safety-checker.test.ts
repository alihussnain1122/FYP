import { describe, expect, it } from "vitest";
import type { VotedMedicine } from "@/server/extraction/types";
import { SafetyChecker, type SafetyData } from "@/server/safety/safety-checker";
import { safetyData } from "@/server/safety/seed-data";

function medicine(brand_name: string): VotedMedicine {
  return {
    brand_name,
    salt: null,
    strength: null,
    quantity: null,
    frequency: null,
    food_timing: null,
    duration_days: null,
    confidence: "high",
    field_confidence: {
      brand_name: "high",
      salt: "high",
      strength: "high",
      quantity: "high",
      frequency: "high",
      food_timing: "high",
      duration_days: "high",
    },
  };
}

function testOnlyData(): SafetyData {
  return {
    reference: {
      status: "reviewed",
      entries: [
        {
          brand_name: "TestDrugA",
          active_ingredient: "TEST_ONLY_SHARED_INGREDIENT",
          strength: null,
        },
        {
          brand_name: "TestDrugB",
          active_ingredient: "TEST_ONLY_SHARED_INGREDIENT",
          strength: null,
        },
      ],
    },
    interactions: {
      status: "reviewed",
      entries: [
        {
          ingredient_a: "TEST_ONLY_SHARED_INGREDIENT",
          ingredient_b: "TEST_ONLY_SHARED_INGREDIENT",
          severity: "medium",
          message_ur: "Test-only warning",
          message_en: "Test-only warning",
        },
      ],
    },
    rules: {
      status: "reviewed",
      duplicate_ingredient: {
        severity: "medium",
        message_ur: "Test-only warning",
        message_en: "Test-only warning",
      },
      plausibility: [
        {
          predicate: {
            field: "quantity",
            operator: "string_not_in",
            value: ["test_only_allowed"],
          },
          severity: "low",
          message_ur: "Test-only warning",
          message_en: "Test-only warning",
        },
      ],
    },
  };
}

describe("SafetyChecker", () => {
  it("returns not_checked while seed reference data is pending", () => {
    const result = new SafetyChecker().checkPrescription(
      [medicine("TestDrugA")],
      safetyData,
    );

    expect(result.status).toBe("not_checked");
    expect(result.reason).toBe("reference_data_pending");
    expect(result.warnings).toEqual([]);
  });

  it("does not claim a check when interaction data is empty", () => {
    const data = testOnlyData();
    data.interactions.entries = [];

    const result = new SafetyChecker().checkPrescription(
      [medicine("TestDrugA")],
      data,
    );

    expect(result.status).toBe("not_checked");
    expect(result.reason).toBe("interaction_data_pending");
  });

  it("does not claim a check for a medicine missing from reviewed references", () => {
    const result = new SafetyChecker().checkPrescription(
      [medicine("UnlistedSyntheticMedicine")],
      testOnlyData(),
    );

    expect(result).toMatchObject({
      status: "not_checked",
      warnings: [],
      reason: "medicine_not_in_reference",
    });
  });

  it("applies only the supplied synthetic test rules", () => {
    const result = new SafetyChecker().checkPrescription(
      [medicine("TestDrugA"), medicine("TestDrugB")],
      testOnlyData(),
    );

    expect(result.status).toBe("checked");
    expect(result.warnings.map((warning) => warning.warning_type)).toEqual([
      "duplicate_ingredient",
      "interaction",
    ]);
  });

  it("never emits an empty-warning success-shaped result for missing data", () => {
    const result = new SafetyChecker().checkPrescription(
      [medicine("TestDrugA")],
      {
        ...testOnlyData(),
        reference: { status: "pending_clinical_review", entries: [] },
      },
    );

    expect(result).toMatchObject({
      status: "not_checked",
      warnings: [],
      reason: "reference_data_pending",
    });
  });
});
