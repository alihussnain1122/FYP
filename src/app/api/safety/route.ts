import { isRecord } from "@/server/extraction/types";
import type { VotedMedicine } from "@/server/extraction/types";
import { getClientAddress, consumeRateLimit } from "@/server/http/rate-limit";
import { readLimitedRequestBody } from "@/server/http/read-limited-body";
import { safetyData } from "@/server/safety/seed-data";
import { SafetyChecker } from "@/server/safety/safety-checker";

export const runtime = "nodejs";

const maximumBodyBytes = 64 * 1024;
const topLevelKeys = ["medicines"];
const medicineKeys = [
  "brand_name",
  "salt",
  "strength",
  "quantity",
  "frequency",
  "food_timing",
  "duration_days",
  "confidence",
  "field_confidence",
];
const confidenceKeys = [
  "brand_name",
  "salt",
  "strength",
  "quantity",
  "frequency",
  "food_timing",
  "duration_days",
];

function onlyKeys(value: Record<string, unknown>, allowed: readonly string[]) {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function validFieldConfidence(value: unknown): boolean {
  return (
    isRecord(value) &&
    onlyKeys(value, confidenceKeys) &&
    confidenceKeys.every((key) => value[key] === "high" || value[key] === "low")
  );
}

function parseMedicine(value: unknown): VotedMedicine | null {
  if (!isRecord(value) || !onlyKeys(value, medicineKeys)) return null;
  const nullableFields = [
    "brand_name",
    "salt",
    "strength",
    "quantity",
    "frequency",
  ];
  if (
    nullableFields.some(
      (key) =>
        value[key] !== null &&
        (typeof value[key] !== "string" || (value[key] as string).length > 500),
    ) ||
    (value.food_timing !== null &&
      value.food_timing !== "before" &&
      value.food_timing !== "after" &&
      value.food_timing !== "with") ||
    (value.duration_days !== null && !Number.isInteger(value.duration_days)) ||
    (value.confidence !== "high" && value.confidence !== "low") ||
    !validFieldConfidence(value.field_confidence)
  ) {
    return null;
  }
  return value as unknown as VotedMedicine;
}

function invalidResponse(): Response {
  return Response.json(
    { error: { code: "invalid_request", retryable: false } },
    { status: 400 },
  );
}

export async function POST(request: Request): Promise<Response> {
  const rateLimit = consumeRateLimit(`safety:${getClientAddress(request)}`);
  if (!rateLimit.allowed) {
    return Response.json(
      { error: { code: "rate_limited", retryable: true } },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maximumBodyBytes) {
    return Response.json(
      { error: { code: "too_large", retryable: false } },
      { status: 413 },
    );
  }
  if (
    !request.headers
      .get("content-type")
      ?.toLocaleLowerCase("en")
      .startsWith("application/json")
  ) {
    return invalidResponse();
  }

  const requestBody = await readLimitedRequestBody(request, maximumBodyBytes);
  if (!requestBody) {
    return Response.json(
      { error: { code: "too_large", retryable: false } },
      { status: 413 },
    );
  }

  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(requestBody));
  } catch {
    return invalidResponse();
  }

  if (
    !isRecord(payload) ||
    !onlyKeys(payload, topLevelKeys) ||
    !Array.isArray(payload.medicines) ||
    payload.medicines.length > 100
  ) {
    return invalidResponse();
  }
  const medicines = payload.medicines.map(parseMedicine);
  if (medicines.some((medicine) => medicine === null)) {
    return invalidResponse();
  }

  const result = new SafetyChecker().checkPrescription(
    medicines as VotedMedicine[],
    safetyData,
  );
  return Response.json(result);
}
