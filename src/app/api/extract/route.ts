import { randomUUID } from "node:crypto";
import {
  hasImageSignature,
  isSupportedImageMime,
} from "@/server/extraction/contract";
import {
  ExtractionPipelineError,
  ProviderTimeoutError,
  isDemonstrationMode,
  runExtraction,
} from "@/server/extraction/run-extraction";
import type { ExtractionSseEvent } from "@/server/extraction/types";
import { getVisionProvider } from "@/server/providers/runtime";
import { safetyData } from "@/server/safety/seed-data";
import { getClientAddress, consumeRateLimit } from "@/server/http/rate-limit";
import { readLimitedRequestBody } from "@/server/http/read-limited-body";
import { safeExtractionLogger } from "@/server/http/safe-logger";

export const runtime = "nodejs";

const maximumImageBytes = 8 * 1024 * 1024;
const maximumMultipartBytes = maximumImageBytes + 128 * 1024;

function sseResponse(request: Request): Response {
  const encoder = new TextEncoder();
  const requestId = randomUUID();
  let canceled = false;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: ExtractionSseEvent) => {
        if (canceled) return;
        controller.enqueue(
          encoder.encode(
            `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`,
          ),
        );
      };

      const emitError = (
        code: ExtractionSseEvent extends infer Event
          ? Event extends { type: "error"; code: infer Code }
            ? Code
            : never
          : never,
        retryable: boolean,
      ) => {
        send({ type: "error", code, retryable });
      };

      void (async () => {
        send({ type: "progress", stage: "received", percent: 5 });
        const address = getClientAddress(request);
        const rateLimit = consumeRateLimit(`extract:${address}`);
        if (!rateLimit.allowed) {
          emitError("rate_limited", true);
          return;
        }

        const contentLength = Number(request.headers.get("content-length"));
        if (
          Number.isFinite(contentLength) &&
          contentLength > maximumMultipartBytes
        ) {
          emitError("too_large", false);
          return;
        }
        if (
          !request.headers
            .get("content-type")
            ?.toLocaleLowerCase("en")
            .startsWith("multipart/form-data")
        ) {
          emitError("invalid_image", false);
          return;
        }

        const requestBody = await readLimitedRequestBody(
          request,
          maximumMultipartBytes,
        );
        if (!requestBody) {
          emitError("too_large", false);
          return;
        }

        let form: FormData;
        try {
          form = await new Response(requestBody, {
            headers: {
              "Content-Type": request.headers.get("content-type") ?? "",
            },
          }).formData();
        } catch {
          emitError("invalid_image", false);
          return;
        }

        const keys = [...new Set([...form.keys()])];
        const images = form.getAll("image");
        if (
          keys.length !== 1 ||
          keys[0] !== "image" ||
          images.length !== 1 ||
          !(images[0] instanceof Blob)
        ) {
          emitError("invalid_image", false);
          return;
        }

        const image = images[0];
        if (image.size > maximumImageBytes) {
          emitError("too_large", false);
          return;
        }
        if (image.size === 0 || !isSupportedImageMime(image.type)) {
          emitError("invalid_image", false);
          return;
        }

        const bytes = new Uint8Array(await image.arrayBuffer());
        if (!hasImageSignature(bytes, image.type)) {
          emitError("invalid_image", false);
          return;
        }

        try {
          const result = await runExtraction(
            { image: bytes, mimeType: image.type },
            {
              provider: getVisionProvider(),
              safetyData,
              requestId,
              logger: safeExtractionLogger,
              onProgress: (progress) => send({ type: "progress", ...progress }),
            },
          );
          send({
            type: "result",
            items: result.items,
            overall_confidence: result.overall_confidence,
            has_low_conf_fields: result.has_low_conf_fields,
            warnings: result.safety.warnings,
            safety_status: result.safety.status,
            runs: result.runs,
            demonstration: isDemonstrationMode(),
          });
        } catch (error) {
          if (error instanceof ExtractionPipelineError) {
            emitError(error.code, error.retryable);
          } else if (error instanceof ProviderTimeoutError) {
            emitError("model_unavailable", true);
          } else {
            safeExtractionLogger.info("extraction_failed", {
              requestId,
              code: "internal",
            });
            emitError("internal", false);
          }
        }
      })()
        .catch(() => {
          if (canceled) return;
          safeExtractionLogger.info("extraction_failed", {
            requestId,
            code: "internal",
          });
          emitError("internal", false);
        })
        .finally(() => {
          if (canceled) return;
          canceled = true;
          controller.close();
        });
    },
    cancel() {
      canceled = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "Content-Type": "text/event-stream; charset=utf-8",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function POST(request: Request): Promise<Response> {
  return sseResponse(request);
}
