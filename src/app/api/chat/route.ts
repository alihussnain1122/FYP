import { createReasoningProvider } from "@/server/providers";
import { ModelNotConfiguredError } from "@/server/providers/types";
import {
  encodeGroundingContext,
  evaluateGroundedAnswer,
  fixedChatFallback,
  isGroundedAnswer,
} from "@/server/chat/grounding";
import type { GroundingContextItem } from "@/server/chat/grounding";
import { isRecord } from "@/server/extraction/types";
import { consumeRateLimit, getClientAddress } from "@/server/http/rate-limit";
import { readLimitedRequestBody } from "@/server/http/read-limited-body";
import { containsRedFlagPhrase } from "@/lib/chat/red-flag-matcher";

export const runtime = "nodejs";

const maximumBodyBytes = 16 * 1024;
const contextKeys = [
  "item_id",
  "medicine_name",
  "strength",
  "quantity",
  "frequency",
  "food_timing",
  "duration_days",
];

function isNullableText(
  value: unknown,
  maximum: number,
): value is string | null {
  return (
    value === null || (typeof value === "string" && value.length <= maximum)
  );
}

function parseContext(value: unknown): GroundingContextItem[] | null {
  if (!Array.isArray(value) || value.length > 50) return null;
  const context: GroundingContextItem[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) return null;
    const itemId = entry.item_id;
    const medicineName = entry.medicine_name;
    const strength = entry.strength;
    const quantity = entry.quantity;
    const frequency = entry.frequency;
    const foodTiming = entry.food_timing;
    const durationDays = entry.duration_days;
    if (
      Object.keys(entry).length !== contextKeys.length ||
      Object.keys(entry).some((key) => !contextKeys.includes(key)) ||
      typeof itemId !== "string" ||
      itemId.length === 0 ||
      itemId.length > 100 ||
      typeof medicineName !== "string" ||
      medicineName.trim().length === 0 ||
      medicineName.length > 200 ||
      !isNullableText(strength, 100) ||
      !isNullableText(quantity, 100) ||
      !isNullableText(frequency, 100) ||
      (foodTiming !== null &&
        foodTiming !== "before" &&
        foodTiming !== "after" &&
        foodTiming !== "with") ||
      (durationDays !== null &&
        (typeof durationDays !== "number" ||
          !Number.isInteger(durationDays) ||
          durationDays < 1 ||
          durationDays > 5000))
    ) {
      return null;
    }
    context.push({
      item_id: itemId,
      medicine_name: medicineName,
      strength,
      quantity,
      frequency,
      food_timing: foodTiming,
      duration_days: durationDays,
    });
  }
  return context;
}

export async function POST(request: Request): Promise<Response> {
  const limit = consumeRateLimit(`chat:${getClientAddress(request)}`);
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
      .startsWith("application/json")
  ) {
    return Response.json(
      { error: { code: "invalid_request" } },
      { status: 400 },
    );
  }
  const body = await readLimitedRequestBody(request, maximumBodyBytes);
  if (!body) {
    return Response.json({ error: { code: "too_large" } }, { status: 413 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return Response.json(
      { error: { code: "invalid_request" } },
      { status: 400 },
    );
  }
  if (
    !isRecord(payload) ||
    Object.keys(payload).length !== 3 ||
    Object.keys(payload).some(
      (key) => !["question", "language", "medicines"].includes(key),
    ) ||
    typeof payload.question !== "string" ||
    payload.question.trim().length === 0 ||
    payload.question.length > 2000 ||
    (payload.language !== "ur" && payload.language !== "en")
  ) {
    return Response.json(
      { error: { code: "invalid_request" } },
      { status: 400 },
    );
  }
  const context = parseContext(payload.medicines);
  if (!context) {
    return Response.json(
      { error: { code: "invalid_context" } },
      { status: 400 },
    );
  }
  const question = payload.question.trim();
  const language = payload.language;
  if (containsRedFlagPhrase(question)) {
    return Response.json({
      answer: fixedChatFallback(language),
      used_item_ids: [],
      red_flag: true,
    });
  }
  if (context.length === 0) {
    return Response.json({
      answer: fixedChatFallback(language),
      used_item_ids: [],
      red_flag: false,
    });
  }

  try {
    const response = await createReasoningProvider().answerGrounded(
      question,
      encodeGroundingContext(context),
      language,
    );
    if (!isGroundedAnswer(response)) {
      return Response.json({
        answer: fixedChatFallback(language),
        used_item_ids: [],
        red_flag: false,
      });
    }
    return Response.json(
      evaluateGroundedAnswer(question, context, response, language),
    );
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
