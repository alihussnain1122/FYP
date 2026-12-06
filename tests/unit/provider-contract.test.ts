import { describe, expect, it } from "vitest";
import {
  hasImageSignature,
  parseRawExtraction,
} from "@/server/extraction/contract";
import { isDemonstrationMode } from "@/server/extraction/run-extraction";
import { CustomVisionProvider } from "@/server/providers/custom";
import { MockReasoningProvider } from "@/server/providers/mock";
import { ModelNotConfiguredError } from "@/server/providers/types";

const validExtraction = {
  schema_version: "1",
  doctor_name: null,
  legible: true,
  medicines: [
    {
      brand_name: "TestDrugA",
      salt: null,
      strength: null,
      quantity: null,
      frequency: null,
      food_timing: null,
      duration_days: null,
      confidence: 0.8,
    },
  ],
};

describe("provider contract and image validation", () => {
  it("accepts a valid schema-v1 extraction", () => {
    expect(parseRawExtraction(validExtraction)).toMatchObject({
      schema_version: "1",
      medicines: [{ brand_name: "TestDrugA" }],
    });
  });

  it("rejects malformed, unlegible, and unknown-field model responses", () => {
    expect(parseRawExtraction("{ malformed")).toBeNull();
    expect(
      parseRawExtraction({ ...validExtraction, unexpected: true }),
    ).toBeNull();
    expect(
      parseRawExtraction({
        ...validExtraction,
        medicines: [{ ...validExtraction.medicines[0], unexpected: "data" }],
      }),
    ).toBeNull();
    expect(
      parseRawExtraction({ ...validExtraction, legible: false }),
    ).toMatchObject({ legible: false });
  });

  it("checks MIME signatures for supported raster image types", () => {
    expect(
      hasImageSignature(Uint8Array.from([0xff, 0xd8, 0xff]), "image/jpeg"),
    ).toBe(true);
    expect(
      hasImageSignature(
        Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        "image/png",
      ),
    ).toBe(true);
    expect(
      hasImageSignature(
        Uint8Array.from([
          0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
        ]),
        "image/webp",
      ),
    ).toBe(true);
    expect(
      hasImageSignature(
        Uint8Array.from([0x25, 0x50, 0x44, 0x46]),
        "application/pdf",
      ),
    ).toBe(false);
  });

  it("labels production mock mode as demonstration output", () => {
    expect(
      isDemonstrationMode({
        NODE_ENV: "production",
        MODEL_PROVIDER: "mock",
      }),
    ).toBe(true);
    expect(
      isDemonstrationMode({
        NODE_ENV: "production",
        MODEL_PROVIDER: "custom",
      }),
    ).toBe(false);
  });

  it("keeps the custom provider stub explicit and offline", async () => {
    const provider = new CustomVisionProvider({
      NODE_ENV: "test",
      CUSTOM_MODEL_URL: "https://example.invalid",
      CUSTOM_MODEL_API_KEY: "synthetic-test-key",
    });

    await expect(
      provider.extract(
        {
          image: new Uint8Array([0xff, 0xd8, 0xff]),
          mimeType: "image/jpeg",
        },
        { runNumber: 1, signal: new AbortController().signal },
      ),
    ).rejects.toBeInstanceOf(ModelNotConfiguredError);
  });

  it("does not label unchanged Urdu text as Roman Urdu in mock mode", async () => {
    await expect(
      new MockReasoningProvider().transliterateUrdu("مصنوعی آزمائش"),
    ).rejects.toBeInstanceOf(ModelNotConfiguredError);
  });
});
