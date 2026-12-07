import { describe, expect, it } from "vitest";
import {
  redFlagPhrases,
  redFlagPhraseReviewStatus,
} from "@/data/red-flag-phrases";
import {
  containsRedFlagPhrase,
  requestsDiagnosisOrNewMedicine,
} from "@/lib/chat/red-flag-matcher";
import {
  evaluateGroundedAnswer,
  fixedChatFallback,
  type GroundingContextItem,
} from "@/server/chat/grounding";
import type { GroundedAnswer } from "@/server/providers/types";

const context: GroundingContextItem[] = [
  {
    item_id: "item-1",
    medicine_name: "TestDrugA",
    strength: "TEST_ONLY_STRENGTH",
    quantity: "TEST_ONLY_DOSE",
    frequency: "OD",
    food_timing: null,
    duration_days: 3,
  },
];

function answer(overrides: Partial<GroundedAnswer> = {}): GroundedAnswer {
  return {
    answer: "The saved item is TestDrugA.",
    grounded: true,
    red_flag: false,
    fallback: false,
    used_item_ids: ["item-1"],
    mentioned_medicine_names: ["TestDrugA"],
    ...overrides,
  };
}

describe("deterministic red-flag phrases", () => {
  it("detects every pending-review phrase and spacing/diacritic variants", () => {
    expect(redFlagPhraseReviewStatus).toBe("pending_clinical_review");
    expect(redFlagPhrases.length).toBeGreaterThan(0);
    for (const phrase of redFlagPhrases) {
      expect(containsRedFlagPhrase(`Please help: ${phrase}!`)).toBe(true);
      expect(containsRedFlagPhrase(phrase.replace(/\s+/gu, "   "))).toBe(true);
      if (/\p{Script=Arabic}/u.test(phrase)) {
        expect(
          containsRedFlagPhrase(
            phrase.replace(/([\u0600-\u06ff])/gu, "$1\u0650"),
          ),
        ).toBe(true);
      }
    }
  });

  it("does not trigger for ordinary saved-prescription questions", () => {
    expect(containsRedFlagPhrase("When is my next saved reminder?")).toBe(
      false,
    );
  });
});

describe("grounded chat response enforcement", () => {
  it("accepts only a cited answer restricted to the supplied saved item", () => {
    expect(
      evaluateGroundedAnswer(
        "What is in my saved prescription?",
        context,
        answer(),
        "en",
      ),
    ).toEqual({
      answer: "The saved item is TestDrugA.",
      used_item_ids: ["item-1"],
      red_flag: false,
    });
  });

  it("uses the fixed fallback for missing or unknown citations", () => {
    for (const response of [
      answer({ used_item_ids: [] }),
      answer({ used_item_ids: ["other-item"] }),
      answer({ used_item_ids: ["item-1", "other-item"] }),
    ]) {
      expect(
        evaluateGroundedAnswer(
          "What is in my saved prescription?",
          context,
          response,
          "en",
        ).answer,
      ).toBe(fixedChatFallback("en"));
    }
  });

  it("uses the fixed fallback for unsupported medicine mentions or ungrounded answers", () => {
    expect(
      evaluateGroundedAnswer(
        "What is in my saved prescription?",
        context,
        answer({ mentioned_medicine_names: ["TestDrugB"] }),
        "en",
      ).answer,
    ).toBe(fixedChatFallback("en"));
    expect(
      evaluateGroundedAnswer(
        "What is in my saved prescription?",
        context,
        answer({ grounded: false }),
        "ur",
      ).answer,
    ).toBe(fixedChatFallback("ur"));
  });

  it("does not answer diagnosis or new-medicine requests", () => {
    for (const question of [
      "Diagnose my condition",
      "Which medicine should I take?",
      "کون سی دوا لوں",
    ]) {
      expect(requestsDiagnosisOrNewMedicine(question)).toBe(true);
      expect(
        evaluateGroundedAnswer(question, context, answer(), "en").answer,
      ).toBe(fixedChatFallback("en"));
    }
  });

  it("raises the emergency flag independently of provider response", () => {
    const result = evaluateGroundedAnswer(
      "I have chest pain",
      context,
      answer(),
      "en",
    );
    expect(result.red_flag).toBe(true);
    expect(result.answer).toBe(fixedChatFallback("en"));
  });
});
