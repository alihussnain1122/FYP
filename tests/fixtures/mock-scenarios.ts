import {
  MockReasoningProvider,
  MockVisionProvider,
} from "@/server/providers/mock";
import type { GroundedAnswer, RawBoxRead } from "@/server/providers/types";
import type { RawExtraction, RawMedicine } from "@/server/extraction/types";

export const scenarioNames = [
  "clean_read",
  "one_field_disagrees",
  "medicine_missing_in_one_run",
  "duplicate_ingredient",
  "interaction_present",
  "implausible_dose",
  "unreadable_photo",
  "two_valid_one_invalid",
  "all_invalid_retake",
  "provider_down",
  "slow_provider",
  "box_valid",
  "box_expired",
  "box_expiring_soon",
  "box_wrong_medicine",
  "box_strength_mismatch",
  "chat_grounded",
  "chat_off_topic",
  "chat_red_flag",
] as const;

export type MockScenarioName = (typeof scenarioNames)[number];

const baseMedicine: RawMedicine = {
  brand_name: "TestDrugA",
  salt: "TEST_ONLY_SALT",
  strength: "TEST_ONLY_STRENGTH",
  quantity: "TEST_ONLY_QUANTITY",
  frequency: "TEST_ONLY_FREQUENCY",
  food_timing: null,
  duration_days: null,
  confidence: 0.8,
};

function extraction(medicines: RawMedicine[] = [baseMedicine]): RawExtraction {
  return {
    schema_version: "1",
    doctor_name: "TestPatientA",
    legible: true,
    medicines,
  };
}

function secondMedicine(): RawMedicine {
  return {
    ...baseMedicine,
    brand_name: "TestDrugB",
  };
}

function expiryDaysFromNow(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function boxResult(overrides: Partial<RawBoxRead> = {}): RawBoxRead {
  return {
    brand_name: "TestDrugA",
    strength: "TEST_ONLY_STRENGTH",
    expiry_date: expiryDaysFromNow(365),
    readable: true,
    confidence: 0.8,
    ...overrides,
  };
}

function reasoningResult(
  overrides: Partial<GroundedAnswer> = {},
): GroundedAnswer {
  return {
    answer: "TEST_ONLY_SAVED_FACT",
    grounded: true,
    red_flag: false,
    fallback: false,
    used_item_ids: ["item-test"],
    mentioned_medicine_names: ["TestDrugA"],
    ...overrides,
  };
}

export function createMockScenario(scenario: MockScenarioName): {
  vision: MockVisionProvider;
  reasoning: MockReasoningProvider;
} {
  const vision = new MockVisionProvider(
    async (_input, runNumber) => {
      switch (scenario) {
        case "one_field_disagrees":
          return extraction([
            {
              ...baseMedicine,
              quantity:
                runNumber === 3
                  ? "TEST_ONLY_OTHER_QUANTITY"
                  : baseMedicine.quantity,
            },
          ]);
        case "medicine_missing_in_one_run":
          return extraction(runNumber === 3 ? [] : [baseMedicine]);
        case "duplicate_ingredient":
        case "interaction_present":
          return extraction([baseMedicine, secondMedicine()]);
        case "implausible_dose":
          return extraction([
            { ...baseMedicine, quantity: "TEST_ONLY_OUTLIER" },
          ]);
        case "unreadable_photo":
          return { ...extraction(), legible: false };
        case "two_valid_one_invalid":
          return runNumber === 3 ? { invalid: true } : extraction();
        case "all_invalid_retake":
          return { invalid: true };
        case "provider_down":
          throw new Error("Synthetic provider outage.");
        case "slow_provider":
          await new Promise((resolve) => setTimeout(resolve, 2100));
          return extraction();
        default:
          return extraction();
      }
    },
    async () => {
      switch (scenario) {
        case "box_valid":
          return boxResult();
        case "box_expired":
          return boxResult({ expiry_date: "1900-01-01" });
        case "box_expiring_soon":
          return boxResult({ expiry_date: expiryDaysFromNow(10) });
        case "box_wrong_medicine":
          return boxResult({ brand_name: "TestDrugB" });
        case "box_strength_mismatch":
          return boxResult({ strength: "TEST_ONLY_STRENGTH_B" });
        default:
          return boxResult({
            brand_name: null,
            strength: null,
            expiry_date: null,
            readable: false,
            confidence: 0,
          });
      }
    },
  );
  const reasoning = new MockReasoningProvider(
    async () => {
      if (scenario === "chat_grounded") return reasoningResult();
      if (scenario === "chat_red_flag") {
        return reasoningResult({ red_flag: true });
      }
      return reasoningResult({
        answer: "TEST_ONLY_FALLBACK",
        grounded: false,
        fallback: true,
      });
    },
    () => "TEST_ONLY_ROMAN_TEXT",
  );
  return { vision, reasoning };
}
