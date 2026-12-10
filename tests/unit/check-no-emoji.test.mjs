import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { findEmojis } from "../../scripts/check-no-emoji.mjs";

describe("TEST-INV-09-EMOJI: emoji checker", () => {
  it("detects pictographic characters", () => {
    expect(findEmojis(String.fromCodePoint(0x1f600))).toHaveLength(1);
  });

  it("accepts generated plain ASCII text", () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[A-Za-z0-9 ]*$/), (text) => {
        expect(findEmojis(text)).toEqual([]);
      }),
    );
  });
});
