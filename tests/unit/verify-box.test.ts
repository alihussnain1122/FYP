import { describe, expect, it } from "vitest";
import { verifyBoxRead } from "@/server/verify/verify-box";
import type { RawBoxRead } from "@/server/providers/types";

const now = Date.parse("2026-03-16T12:00:00.000Z");
const medicines = [
  {
    item_id: "item-1",
    brand_name: "TestDrugA",
    strength: "TEST_ONLY_STRENGTH",
  },
];

function reading(overrides: Partial<RawBoxRead> = {}): RawBoxRead {
  return {
    brand_name: "TestDrugA",
    strength: "TEST_ONLY_STRENGTH",
    expiry_date: "2027-01-01",
    readable: true,
    confidence: 0.8,
    ...overrides,
  };
}

describe("medicine-box verification", () => {
  it("matches saved name and strength and labels expiry within 30 days", () => {
    expect(
      verifyBoxRead(reading({ expiry_date: "2026-04-15" }), medicines, now),
    ).toMatchObject({
      match_status: "match",
      expiry_status: "expiring_soon",
      matched_item_id: "item-1",
    });
  });

  it("returns separate strength mismatch and not-in-prescription outcomes", () => {
    expect(
      verifyBoxRead(
        reading({ strength: "TEST_ONLY_STRENGTH_B" }),
        medicines,
        now,
      ).match_status,
    ).toBe("strength_mismatch");
    expect(
      verifyBoxRead(reading({ brand_name: "TestDrugB" }), medicines, now)
        .match_status,
    ).toBe("not_in_prescription");
  });

  it("does not infer match or expiry when required text is unreadable", () => {
    expect(
      verifyBoxRead(
        reading({ readable: false, brand_name: null, expiry_date: null }),
        medicines,
        now,
      ),
    ).toMatchObject({
      match_status: "unreadable",
      expiry_status: "unreadable",
      matched_item_id: null,
    });
  });

  it("uses date-only expiry boundaries without clinical inference", () => {
    expect(
      verifyBoxRead(reading({ expiry_date: "2026-03-15" }), medicines, now)
        .expiry_status,
    ).toBe("expired");
    expect(
      verifyBoxRead(reading({ expiry_date: "2026-04-16" }), medicines, now)
        .expiry_status,
    ).toBe("valid");
    expect(
      verifyBoxRead(reading({ expiry_date: "2026-02-31" }), medicines, now)
        .expiry_status,
    ).toBe("unreadable");
  });

  it("keeps a date-only expiry valid through the end of that day in Karachi", () => {
    const justBeforeKarachiMidnight = Date.parse("2026-03-16T18:59:59.999Z");
    const justAfterKarachiMidnight = Date.parse("2026-03-16T19:00:00.001Z");

    expect(
      verifyBoxRead(
        reading({ expiry_date: "2026-03-16" }),
        medicines,
        justBeforeKarachiMidnight,
      ).expiry_status,
    ).toBe("expiring_soon");
    expect(
      verifyBoxRead(
        reading({ expiry_date: "2026-03-16" }),
        medicines,
        justAfterKarachiMidnight,
      ).expiry_status,
    ).toBe("expired");
  });
});
