import { createReasoningProvider } from "@/server/providers";
import { ModelNotConfiguredError } from "@/server/providers/types";
import { consumeRateLimit, getClientAddress } from "@/server/http/rate-limit";
import { readLimitedRequestBody } from "@/server/http/read-limited-body";

export const runtime = "nodejs";

const maximumBodyBytes = 2 * 1024;
const maximumTextLength = 500;

function failure(code: string, status: number): Response {
  return Response.json({ error: { code } }, { status });
}

export async function POST(request: Request): Promise<Response> {
  const rateLimit = consumeRateLimit(`translit:${getClientAddress(request)}`);
  if (!rateLimit.allowed) {
    return Response.json(
      { error: { code: "rate_limited" } },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }
  if (
    !request.headers
      .get("content-type")
      ?.toLocaleLowerCase("en")
      .startsWith("application/json")
  ) {
    return failure("invalid_request", 400);
  }
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maximumBodyBytes) {
    return failure("too_large", 413);
  }
  const body = await readLimitedRequestBody(request, maximumBodyBytes);
  if (!body) return failure("too_large", 413);

  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return failure("invalid_request", 400);
  }
  if (
    typeof payload !== "object" ||
    payload === null ||
    Array.isArray(payload) ||
    Object.keys(payload).length !== 1 ||
    !("text" in payload) ||
    typeof payload.text !== "string" ||
    payload.text.trim().length === 0 ||
    payload.text.length > maximumTextLength
  ) {
    return failure("invalid_request", 400);
  }

  try {
    const romanUrdu = await createReasoningProvider().transliterateUrdu(
      payload.text,
    );
    if (romanUrdu.length > maximumTextLength * 4) {
      return failure("provider_output_invalid", 502);
    }
    return Response.json({ romanUrdu });
  } catch (error) {
    if (error instanceof ModelNotConfiguredError) {
      return failure("model_unavailable", 503);
    }
    throw error;
  }
}
