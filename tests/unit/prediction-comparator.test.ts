import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  PredictionComparator,
  normalizeEasternArabicDigits,
  normalizeMedicineName,
} from "@/server/voting/prediction-comparator";
import type { RawExtraction, RawMedicine } from "@/server/extraction/types";

function medicine(overrides: Partial<RawMedicine> = {}): RawMedicine {
  return {
    brand_name: "TestDrugA",
    salt: "TEST_ONLY_SALT",
    strength: "TEST_ONLY_STRENGTH",
    quantity: "TEST_ONLY_QUANTITY",
    frequency: "TEST_ONLY_FREQUENCY",
    food_timing: "with",
    duration_days: 1,
    confidence: 0.8,
    ...overrides,
  };
}

function run(medicines: RawMedicine[]): RawExtraction {
  return {
    schema_version: "1",
    doctor_name: null,
    legible: true,
    medicines,
  };
}

describe("PredictionComparator", () => {
  it("is invariant to run and medicine ordering", () => {
    const sourceRuns = [
      run([medicine(), medicine({ brand_name: "TestDrugB" })]),
      run([medicine({ brand_name: "TestDrugB" }), medicine()]),
      run([medicine(), medicine({ brand_name: "TestDrugB" })]),
    ];
    const expected = new PredictionComparator().compare(sourceRuns);

    fc.assert(
      fc.property(
        fc.shuffledSubarray(sourceRuns, {
          minLength: sourceRuns.length,
          maxLength: sourceRuns.length,
        }),
        (shuffledRuns) => {
          expect(new PredictionComparator().compare(shuffledRuns)).toEqual(
            expected,
          );
        },
      ),
    );
  });

  it("never emits a value that was not present in the input runs", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.constantFrom(
            null,
            "TEST_ONLY_QUANTITY_A",
            "TEST_ONLY_QUANTITY_B",
            "TEST_ONLY_QUANTITY_C",
          ),
          { minLength: 2, maxLength: 3 },
        ),
        (quantities) => {
          const output = new PredictionComparator().compare(
            quantities.map((quantity) =>
              run([medicine({ quantity, salt: quantity })]),
            ),
          );
          const inputValues = new Set<string | null>(quantities);
          const item = output.items[0];
          if (!item) throw new Error("Expected one aggregated medicine.");
          for (const value of [item.quantity, item.salt]) {
            expect(value === null || inputValues.has(value)).toBe(true);
          }
        },
      ),
    );
  });

  it("majority-votes only quantity, frequency, and food timing", () => {
    const result = new PredictionComparator().compare([
      run([
        medicine({
          quantity: "TEST_ONLY_QUANTITY_A",
          salt: "TEST_ONLY_SALT_A",
        }),
      ]),
      run([
        medicine({
          quantity: "TEST_ONLY_QUANTITY_A",
          salt: "TEST_ONLY_SALT_A",
        }),
      ]),
      run([
        medicine({
          quantity: "TEST_ONLY_QUANTITY_B",
          salt: "TEST_ONLY_SALT_B",
        }),
      ]),
    ]);

    expect(result.items[0].quantity).toBe("TEST_ONLY_QUANTITY_A");
    expect(result.items[0].field_confidence.quantity).toBe("low");
    expect(result.items[0].salt).toBeNull();
    expect(result.items[0].field_confidence.salt).toBe("low");
    expect(result.has_low_conf_fields).toBe(true);
  });

  it("nulls every non-voted field and flags it when extraction runs disagree", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(
          ["TestDrugA", "TestDrugB"] as const,
          ["TestDrugB", "TestDrugC"] as const,
        ),
        fc.constantFrom(
          ["TEST_ONLY_SALT_A", "TEST_ONLY_SALT_B"] as const,
          ["TEST_ONLY_SALT_B", "TEST_ONLY_SALT_C"] as const,
        ),
        fc.constantFrom(
          ["TEST_ONLY_STRENGTH_A", "TEST_ONLY_STRENGTH_B"] as const,
          ["TEST_ONLY_STRENGTH_B", "TEST_ONLY_STRENGTH_C"] as const,
        ),
        fc.constantFrom([1, 2] as const, [2, 3] as const),
        (brandNames, salts, strengths, durations) => {
          const result = new PredictionComparator().compare([
            run([
              medicine({
                brand_name: brandNames[0],
                salt: salts[0],
                strength: strengths[0],
                duration_days: durations[0],
              }),
            ]),
            run([
              medicine({
                brand_name: brandNames[1],
                salt: salts[1],
                strength: strengths[1],
                duration_days: durations[1],
              }),
            ]),
          ]);
          const item = result.items[0];
          if (!item) throw new Error("Expected the close names to group.");

          expect(item.brand_name).toBeNull();
          expect(item.field_confidence.brand_name).toBe("low");
          expect(item.salt).toBeNull();
          expect(item.field_confidence.salt).toBe("low");
          expect(item.strength).toBeNull();
          expect(item.field_confidence.strength).toBe("low");
          expect(item.duration_days).toBeNull();
          expect(item.field_confidence.duration_days).toBe("low");
          expect(result.has_low_conf_fields).toBe(true);
        },
      ),
    );
  });

  it("drops medicines seen in fewer than half of three or more runs", () => {
    const result = new PredictionComparator().compare([
      run([medicine(), medicine({ brand_name: "TestDrugB" })]),
      run([medicine()]),
      run([medicine()]),
    ]);

    expect(result.items.map((item) => item.brand_name)).toEqual(["TestDrugA"]);
  });

  it("turns tied field votes into null and marks the field low-confidence", () => {
    const result = new PredictionComparator().compare([
      run([medicine({ quantity: "TEST_ONLY_QUANTITY_A" })]),
      run([medicine({ quantity: "TEST_ONLY_QUANTITY_B" })]),
    ]);

    expect(result.items[0].quantity).toBeNull();
    expect(result.items[0].field_confidence.quantity).toBe("low");
    expect(result.has_low_conf_fields).toBe(true);
  });

  it("groups names by prefix, edit distance, and dosage-form removal", () => {
    const result = new PredictionComparator().compare([
      run([medicine({ brand_name: "TestDrugA tablet" })]),
      run([medicine({ brand_name: "TestDrgA" })]),
    ]);

    expect(result.items).toHaveLength(1);
    expect(normalizeMedicineName("TestDrugA TABLET")).toBe("testdruga");
  });

  it("normalizes Eastern Arabic digits before voting", () => {
    expect(normalizeEasternArabicDigits("١۲٣")).toBe("123");
    const result = new PredictionComparator().compare([
      run([medicine({ quantity: "٠١" })]),
      run([medicine({ quantity: "۰۱" })]),
    ]);

    expect(normalizeEasternArabicDigits(result.items[0].quantity ?? "")).toBe(
      "01",
    );
  });

  it("calculates overall confidence as mean model confidence times agreement", () => {
    const result = new PredictionComparator().compare([
      run([medicine({ confidence: 0.8 })]),
      run([medicine({ confidence: 0.8 })]),
    ]);

    expect(result.overall_confidence).toBeCloseTo(0.8);
  });

  it("calculates agreement from the three Table 4.5 voted fields", () => {
    const result = new PredictionComparator().compare([
      run([medicine({ quantity: "TEST_ONLY_QUANTITY_A", confidence: 0.8 })]),
      run([medicine({ quantity: "TEST_ONLY_QUANTITY_A", confidence: 0.8 })]),
      run([medicine({ quantity: "TEST_ONLY_QUANTITY_B", confidence: 0.8 })]),
    ]);

    expect(result.overall_confidence).toBeCloseTo(0.8 * (8 / 9));
  });
});
