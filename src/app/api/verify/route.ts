import { randomUUID } from "node:crypto";
import {
  hasImageSignature,
  isSupportedImageMime,
} from "@/server/extraction/contract";
import type { ExtractionInput } from "@/server/extraction/types";
import { getVisionProvider } from "@/server/providers/runtime";
import { isRecord } from "@/server/extraction/types";
import { consumeRateLimit, getClientAddress } from "@/server/http/rate-limit";
import { readLimitedRequestBody } from "@/server/http/read-limited-body";
import { ModelNotConfiguredError } from "@/server/providers/types";
import {
  verifyBoxRead,
  type SavedMedicineMatch,
} from "@/server/verify/verify-box";

export const runtime = "nodejs";

const maximumImageBytes = 8 * 1024 * 1024;
const maximumBodyBytes = maximumImageBytes + 64 * 1024;
const medicineKeys = ["item_id", "brand_name", "strength"];

function invalidRequest(status = 400): Response {
  return Response.json({ error: { code: "invalid_request" } }, { status });
}

function parseMedicines(value: unknown): SavedMedicineMatch[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  const medicines: SavedMedicineMatch[] = [];
  for (const entry of value) {
    if (
      !isRecord(entry) ||
      Object.keys(entry).some((key) => !medicineKeys.includes(key)) ||
      Object.keys(entry).length !== medicineKeys.length ||
      typeof entry.item_id !== "string" ||
      entry.item_id.length === 0 ||
      entry.item_id.length > 100 ||
      typeof entry.brand_name !== "string" ||
      entry.brand_name.trim().length === 0 ||
      entry.brand_name.length > 200 ||
      (entry.strength !== null &&
        (typeof entry.strength !== "string" || entry.strength.length > 100))
    ) {
      return null;
    }
    medicines.push({
      item_id: entry.item_id,
      brand_name: entry.brand_name,
      strength: entry.strength as string | null,
    });
  }
  return medicines;
}

function validReading(value: unknown): value is {
  brand_name: string | null;
  strength: string | null;
  expiry_date: string | null;
  readable: boolean;
  confidence: number;
} {
  return (
    isRecord(value) &&
    (value.brand_name === null || typeof value.brand_name === "string") &&
    (value.strength === null || typeof value.strength === "string") &&
    (value.expiry_date === null || typeof value.expiry_date === "string") &&
    typeof value.readable === "boolean" &&
    typeof value.confidence === "number" &&
    Number.isFinite(value.confidence) &&
    value.confidence >= 0 &&
    value.confidence <= 1
  );
}

export async function POST(request: Request): Promise<Response> {
  const limit = consumeRateLimit(`verify:${getClientAddress(request)}`);
  if (!limit.allowed) {
    return Response.json(
      { error: { code: "rate_limited" } },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }
  if (
    !request.headers
      .get("content-type")
      ?.toLocaleLowerCase("en")
      .startsWith("multipart/form-data")
  ) {
    return invalidRequest();
  }
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maximumBodyBytes) {
    return invalidRequest(413);
  }
  const bytes = await readLimitedRequestBody(request, maximumBodyBytes);
  if (!bytes) return invalidRequest(413);

  let form: FormData;
  try {
    form = await new Response(bytes, {
      headers: { "Content-Type": request.headers.get("content-type") ?? "" },
    }).formData();
  } catch {
    return invalidRequest();
  }
  const image = form.get("image");
  const medicineValue = form.get("medicines");
  if (
    [...form.keys()].some((key) => !["image", "medicines"].includes(key)) ||
    form.getAll("image").length !== 1 ||
    form.getAll("medicines").length !== 1 ||
    !(image instanceof Blob) ||
    image.size === 0 ||
    image.size > maximumImageBytes ||
    !isSupportedImageMime(image.type) ||
    typeof medicineValue !== "string" ||
    medicineValue.length > 32 * 1024
  ) {
    return invalidRequest();
  }

  let medicines: SavedMedicineMatch[] | null;
  try {
    medicines = parseMedicines(JSON.parse(medicineValue));
  } catch {
    return invalidRequest();
  }
  if (!medicines || medicines.length === 0) return invalidRequest();

  const input: ExtractionInput = {
    image: new Uint8Array(await image.arrayBuffer()),
    mimeType: image.type as ExtractionInput["mimeType"],
  };
  if (!hasImageSignature(input.image, input.mimeType)) return invalidRequest();

  try {
    const reading = await getVisionProvider().readBox(input, {
      signal: AbortSignal.timeout(15_000),
    });
    if (!validReading(reading)) {
      return Response.json(
        { error: { code: "provider_output_invalid" } },
        { status: 502 },
      );
    }
    const result = verifyBoxRead(reading, medicines);
    return Response.json({ ...result, box_id: randomUUID() });
  } catch (error) {
    if (error instanceof ModelNotConfiguredError) {
      return Response.json(
        { error: { code: "model_unavailable" } },
        { status: 503 },
      );
    }
    throw error;
  }
}
