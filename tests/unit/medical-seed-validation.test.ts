import { describe, expect, it } from "vitest";
import { validateMedicalSeeds } from "@/server/safety/seed-validation.mjs";

const reference = {
  status: "reviewed",
  source: "Synthetic fixture source; not clinical data.",
  reviewed_by: "SyntheticFixtureReviewer",
  reviewed_on: "2026-01-02",
  entries: [
    {
      brand_name: "TestDrugSeedA",
      active_ingredient: "SyntheticIngredientA",
      strength: "SYNTHETIC_STRENGTH_A",
    },
    {
      brand_name: "TestDrugSeedB",
      active_ingredient: "SyntheticIngredientB",
      strength: "SYNTHETIC_STRENGTH_B",
    },
  ],
};

const interactions = {
  status: "reviewed",
  source: "Synthetic fixture source; not clinical data.",
  reviewed_by: "SyntheticFixtureReviewer",
  reviewed_on: "2026-01-02",
  entries: [
    {
      ingredient_a: "SyntheticIngredientA",
      ingredient_b: "SyntheticIngredientB",
      severity: "low",
      message_ur: "مصنوعی آزمائشی انتباہ",
      message_en: "Synthetic test warning",
    },
  ],
};

describe("TEST-SEED-01: medical seed validation", () => {
  it("accepts reviewed synthetic fixtures with referenced ingredients", () => {
    expect(() => validateMedicalSeeds(reference, interactions)).not.toThrow();
  });

  it("rejects duplicate normalized brand names", () => {
    const duplicate = {
      ...reference,
      entries: [
        ...reference.entries,
        { ...reference.entries[0], brand_name: " testdrugseeda " },
      ],
    };
    expect(() => validateMedicalSeeds(duplicate, interactions)).toThrow(
      /Duplicate medicine brand name/,
    );
  });

  it("rejects interactions that reference unknown ingredients", () => {
    const missingIngredient = {
      ...interactions,
      entries: [
        {
          ...interactions.entries[0],
          ingredient_b: "SyntheticIngredientNotPresent",
        },
      ],
    };
    expect(() => validateMedicalSeeds(reference, missingIngredient)).toThrow(
      /unknown ingredient/,
    );
  });

  it("requires reviewer and date when a seed is marked reviewed", () => {
    expect(() =>
      validateMedicalSeeds(
        { ...reference, reviewed_by: null, reviewed_on: null },
        interactions,
      ),
    ).toThrow(/reviewer and review date/);
  });
});
