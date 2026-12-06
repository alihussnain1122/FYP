import { describe, expect, it } from "vitest";
import { calculateClarity } from "@/lib/capture/preprocess";

describe("client-side capture clarity analysis", () => {
  it("rejects dark, low-detail pixels", () => {
    const pixels = new Uint8ClampedArray(5 * 5 * 4);
    for (let index = 3; index < pixels.length; index += 4) {
      pixels[index] = 255;
    }

    const result = calculateClarity(pixels, 5, 5);

    expect(result.clear).toBe(false);
    expect(result.meanLuminance).toBe(0);
    expect(result.laplacianVariance).toBe(0);
  });

  it("rejects malformed image dimensions", () => {
    expect(() => calculateClarity(new Uint8ClampedArray(4), 1, 1)).toThrow(
      "Image pixels are incomplete.",
    );
  });
});
