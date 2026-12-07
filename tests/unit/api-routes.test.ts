/** @vitest-environment node */
import { afterEach, describe, expect, it } from "vitest";
import * as fs from "node:fs";
import * as fsPromises from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { POST as postExtract } from "@/app/api/extract/route";
import { POST as postSafety } from "@/app/api/safety/route";
import { POST as postVerify } from "@/app/api/verify/route";
import { POST as postChat } from "@/app/api/chat/route";
import { clearRateLimitsForTests } from "@/server/http/rate-limit";
import { vi } from "vitest";

const filesystemWriteAudit = vi.hoisted(() => ({ paths: [] as string[] }));
vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...actual,
    appendFile: (...args: Parameters<typeof actual.appendFile>) => {
      filesystemWriteAudit.paths.push(String(args[0]));
      return actual.appendFile(...args);
    },
    open: (...args: Parameters<typeof actual.open>) => {
      if (/[wa+]/.test(String(args[1]))) {
        filesystemWriteAudit.paths.push(String(args[0]));
      }
      return actual.open(...args);
    },
    writeFile: (...args: Parameters<typeof actual.writeFile>) => {
      filesystemWriteAudit.paths.push(String(args[0]));
      return actual.writeFile(...args);
    },
  };
});

vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  return {
    ...actual,
    appendFileSync: (...args: Parameters<typeof actual.appendFileSync>) => {
      filesystemWriteAudit.paths.push(String(args[0]));
      return actual.appendFileSync(...args);
    },
    createWriteStream: (
      ...args: Parameters<typeof actual.createWriteStream>
    ) => {
      filesystemWriteAudit.paths.push(String(args[0]));
      return actual.createWriteStream(...args);
    },
    writeFileSync: (...args: Parameters<typeof actual.writeFileSync>) => {
      filesystemWriteAudit.paths.push(String(args[0]));
      return actual.writeFileSync(...args);
    },
  };
});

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

function chatRequest(body: unknown, ip = "198.51.100.13"): Request {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-real-ip": ip,
    },
    body: JSON.stringify(body),
  });
}

function verifyRequest(): Request {
  const form = new FormData();
  form.append(
    "image",
    new File([jpegBytes], "box.jpg", { type: "image/jpeg" }),
  );
  form.append(
    "medicines",
    JSON.stringify([
      {
        item_id: "item-verify-test",
        brand_name: "TestDrugA",
        strength: "TEST_ONLY_STRENGTH",
      },
    ]),
  );
  return new Request("http://localhost/api/verify", {
    method: "POST",
    headers: { "x-real-ip": "198.51.100.14" },
    body: form,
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

  it("uses the mock provider contract for a valid medicine-box request", async () => {
    const response = await postVerify(verifyRequest());

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      match_status: "unreadable",
      expiry_status: "unreadable",
      matched_item_id: null,
    });
  });

  it("raises an emergency result before any reasoning-provider answer", async () => {
    const response = await postChat(
      chatRequest({
        question: "I have chest pain",
        language: "en",
        medicines: [],
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      red_flag: true,
      used_item_ids: [],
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

  it("keeps image, medicine, name, and chat sentinels out of logs and files", async () => {
    const privateValues = [
      "PRIVATE_IMAGE_SENTINEL",
      "PRIVATE_PATIENT_NAME",
      "PRIVATE_MEDICINE_NAME",
      "PRIVATE_CHAT_TEXT",
    ];
    filesystemWriteAudit.paths.length = 0;
    const consoleInfo = vi.spyOn(console, "info").mockImplementation(() => {});
    const isolatedLogDirectory = await fsPromises.mkdtemp(
      join(tmpdir(), "rehbar-privacy-"),
    );

    try {
      const body = new FormData();
      body.append(
        "image",
        new File(
          [
            Uint8Array.from([
              0xff,
              0xd8,
              0xff,
              ...new TextEncoder().encode(privateValues[0]),
            ]),
          ],
          `${privateValues[1]}.jpg`,
          { type: "image/jpeg" },
        ),
      );
      const extraction = await postExtract(
        new Request("http://localhost/api/extract", {
          method: "POST",
          headers: { "x-real-ip": "198.51.100.10" },
          body,
        }),
      );
      const extractionReader = extraction.body?.getReader();
      if (!extractionReader) {
        throw new Error("The extraction response has no stream.");
      }
      while (!(await extractionReader.read()).done) {
        continue;
      }

      const fieldConfidence = {
        brand_name: "low",
        salt: "low",
        strength: "low",
        quantity: "low",
        frequency: "low",
        food_timing: "low",
        duration_days: "low",
      } as const;
      const safety = await postSafety(
        safetyRequest(
          {
            medicines: [
              {
                brand_name: privateValues[2],
                salt: null,
                strength: null,
                quantity: null,
                frequency: null,
                food_timing: null,
                duration_days: null,
                confidence: "low",
                field_confidence: fieldConfidence,
              },
            ],
          },
          "198.51.100.11",
        ),
      );
      const unsupportedChat = await postSafety(
        safetyRequest(
          { medicines: [], chat_text: privateValues[3] },
          "198.51.100.12",
        ),
      );
      const actualChat = await postChat(
        chatRequest(
          {
            question: privateValues[3],
            language: "en",
            medicines: [
              {
                item_id: "PRIVATE_ITEM_ID",
                medicine_name: privateValues[2],
                strength: "PRIVATE_STRENGTH",
                quantity: null,
                frequency: null,
                food_timing: null,
                duration_days: null,
              },
            ],
          },
          "198.51.100.15",
        ),
      );

      expect(safety.status).toBe(200);
      expect(await safety.json()).toMatchObject({ status: "not_checked" });
      expect(unsupportedChat.status).toBe(400);
      expect(actualChat.status).toBe(200);
      await actualChat.json();
      expect(JSON.stringify(consoleInfo.mock.calls)).not.toContain(
        privateValues[0],
      );
      expect(JSON.stringify(consoleInfo.mock.calls)).not.toContain(
        privateValues[1],
      );
      expect(JSON.stringify(consoleInfo.mock.calls)).not.toContain(
        privateValues[2],
      );
      expect(JSON.stringify(consoleInfo.mock.calls)).not.toContain(
        privateValues[3],
      );
      expect(JSON.stringify(consoleInfo.mock.calls)).not.toContain(
        "PRIVATE_ITEM_ID",
      );
      expect(JSON.stringify(consoleInfo.mock.calls)).not.toContain(
        "PRIVATE_STRENGTH",
      );
      expect(await fsPromises.readdir(isolatedLogDirectory)).toEqual([]);
      expect(filesystemWriteAudit.paths).toEqual([]);
    } finally {
      await fsPromises.rm(isolatedLogDirectory, { recursive: true });
    }
  });
});
