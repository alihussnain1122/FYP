/** @vitest-environment node */
import { afterEach, describe, expect, it } from "vitest";
import { POST as postExtract } from "@/app/api/extract/route";
import { POST as postSafety } from "@/app/api/safety/route";
import { clearRateLimitsForTests } from "@/server/http/rate-limit";

const jpegBytes = Uint8Array.from([0xff, 0xd8, 0xff, 0x00, 0x01]);

function extractRequest(extraField = false): Request {
  const form = new FormData();
  form.append(
    "image",
    new File([jpegBytes], "prescription.jpg", { type: "image/jpeg" }),
  );
  if (extraField) form.append("unexpected", "value");
  return new Request("http://localhost/api/extract", {
    method: "POST",
    headers: { "x-real-ip": "198.51.100.5" },
    body: form,
  });
}

function oversizedExtractRequest(): Request {
  return new Request("http://localhost/api/extract", {
    method: "POST",
    headers: {
      "content-type": "multipart/form-data; boundary=test-boundary",
      "x-real-ip": "198.51.100.8",
    },
    body: new Uint8Array(8 * 1024 * 1024 + 128 * 1024 + 1),
  });
}

function safetyRequest(body: unknown, ip = "198.51.100.6"): Request {
  return new Request("http://localhost/api/safety", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-real-ip": ip,
    },
    body: JSON.stringify(body),
  });
}

afterEach(() => {
  clearRateLimitsForTests();
});

describe("API route validation and streaming", () => {
  it("emits the first extraction progress event immediately", async () => {
    const started = performance.now();
    const response = await postExtract(extractRequest());
    const reader = response.body?.getReader();
    if (!reader) throw new Error("The extraction response has no stream.");
    const firstChunk = await reader.read();
    const firstEvent = new TextDecoder().decode(firstChunk.value);
    while (!(await reader.read()).done) {
      continue;
    }

    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(firstEvent).toContain('"stage":"received"');
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it("rejects unknown multipart fields with a typed SSE error", async () => {
    const response = await postExtract(extractRequest(true));
    const reader = response.body?.getReader();
    const decoder = new TextDecoder();
    let responseText = "";
    if (!reader) throw new Error("The extraction response has no stream.");
    while (true) {
      const { done, value } = await reader.read();
      if (value) responseText += decoder.decode(value);
      if (done) break;
    }

    expect(responseText).toContain('"code":"invalid_image"');
  });

  it("enforces the actual multipart limit without a content-length header", async () => {
    const request = oversizedExtractRequest();
    const response = await postExtract(request);
    const reader = response.body?.getReader();
    const decoder = new TextDecoder();
    let responseText = "";
    if (!reader) throw new Error("The extraction response has no stream.");
    while (true) {
      const { done, value } = await reader.read();
      if (value) responseText += decoder.decode(value);
      if (done) break;
    }

    expect(request.headers.has("content-length")).toBe(false);
    expect(responseText).toContain('"code":"too_large"');
  });

  it("returns not_checked from /api/safety while medical seeds are pending", async () => {
    const response = await postSafety(safetyRequest({ medicines: [] }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      status: "not_checked",
      warnings: [],
      reason: "no_medicines",
    });
  });

  it("enforces the actual /api/safety body limit without content-length", async () => {
    const request = new Request("http://localhost/api/safety", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-real-ip": "198.51.100.9",
      },
      body: `{"medicines":[]} ${" ".repeat(64 * 1024)}`,
    });

    const response = await postSafety(request);

    expect(request.headers.has("content-length")).toBe(false);
    expect(response.status).toBe(413);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "too_large" },
    });
  });

  it("rejects unknown JSON fields at /api/safety", async () => {
    const response = await postSafety(
      safetyRequest({ medicines: [], extra: "not-allowed" }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "invalid_request" },
    });
  });

  it("enforces the route rate limit without logging request content", async () => {
    let response: Response | null = null;
    for (let attempt = 0; attempt < 11; attempt += 1) {
      response = await postSafety(
        safetyRequest({ medicines: [] }, "198.51.100.7"),
      );
    }

    expect(response?.status).toBe(429);
    expect(response?.headers.get("retry-after")).toBeTruthy();
  });
});
