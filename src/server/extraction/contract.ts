import { isRecord, type RawExtraction, type RawMedicine } from "./types";

const extractionKeys = [
  "schema_version",
  "doctor_name",
  "legible",
  "medicines",
] as const;
const medicineKeys = [
  "brand_name",
  "salt",
  "strength",
  "quantity",
  "frequency",
  "food_timing",
  "duration_days",
  "confidence",
] as const;
const stringFields = [
  "brand_name",
  "salt",
  "strength",
  "quantity",
  "frequency",
] as const;

function hasOnlyKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function isNullableString(
  value: unknown,
  maximumLength = 500,
): value is string | null {
  return (
    value === null ||
    (typeof value === "string" && value.length <= maximumLength)
  );
}

function parseMedicine(value: unknown): RawMedicine | null {
  if (!isRecord(value) || !hasOnlyKeys(value, medicineKeys)) return null;

  if (
    !stringFields.every((field) =>
      field === "brand_name"
        ? typeof value[field] === "string" &&
          value[field].trim().length > 0 &&
          value[field].length <= 500
        : isNullableString(value[field]),
    )
  ) {
    return null;
  }

  if (
    value.food_timing !== null &&
    value.food_timing !== "before" &&
    value.food_timing !== "after" &&
    value.food_timing !== "with"
  ) {
    return null;
  }

  if (
    value.duration_days !== null &&
    (typeof value.duration_days !== "number" ||
      !Number.isInteger(value.duration_days))
  ) {
    return null;
  }

  if (
    typeof value.confidence !== "number" ||
    !Number.isFinite(value.confidence) ||
    value.confidence < 0 ||
    value.confidence > 1
  ) {
    return null;
  }

  return {
    brand_name: value.brand_name as string,
    salt: value.salt as string | null,
    strength: value.strength as string | null,
    quantity: value.quantity as string | null,
    frequency: value.frequency as string | null,
    food_timing: value.food_timing,
    duration_days: value.duration_days as number | null,
    confidence: value.confidence,
  };
}

export function parseRawExtraction(value: unknown): RawExtraction | null {
  let candidate = value;
  if (typeof candidate === "string") {
    try {
      candidate = JSON.parse(candidate) as unknown;
    } catch {
      return null;
    }
  }
  if (!isRecord(candidate) || !hasOnlyKeys(candidate, extractionKeys)) {
    return null;
  }
  if (
    candidate.schema_version !== "1" ||
    (candidate.doctor_name !== null &&
      !isNullableString(candidate.doctor_name)) ||
    typeof candidate.legible !== "boolean" ||
    !Array.isArray(candidate.medicines) ||
    candidate.medicines.length > 100
  ) {
    return null;
  }

  const medicines = candidate.medicines.map(parseMedicine);
  if (medicines.some((medicine) => medicine === null)) return null;

  return {
    schema_version: "1",
    doctor_name: candidate.doctor_name as string | null,
    legible: candidate.legible,
    medicines: medicines as RawMedicine[],
  };
}

export function isSupportedImageMime(
  value: string,
): value is "image/jpeg" | "image/png" | "image/webp" {
  return (
    value === "image/jpeg" || value === "image/png" || value === "image/webp"
  );
}

export function hasImageSignature(
  bytes: Uint8Array,
  mimeType: string,
): boolean {
  if (mimeType === "image/jpeg") {
    return (
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff
    );
  }
  if (mimeType === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mimeType === "image/webp") {
    return (
      bytes.length >= 12 &&
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
    );
  }
  return false;
}
