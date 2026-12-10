import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.use({ serviceWorkers: "block" });

function syntheticPdf(): Buffer {
  const content = "BT /F1 26 Tf 72 700 Td (Synthetic local PDF page) Tj ET\n";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}endstream`,
  ];
  let document = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, body] of objects.entries()) {
    offsets.push(Buffer.byteLength(document));
    document += `${index + 1} 0 obj\n${body}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(document);
  document += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  document += offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`)
    .join("");
  document += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(document);
}

async function temporaryCaptureCount(page: import("@playwright/test").Page) {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("rehbar-e-sehat");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const records = await new Promise<Array<{ prescription_id: string }>>(
      (resolve, reject) => {
        const request = database
          .transaction("prescription", "readonly")
          .objectStore("prescription")
          .getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      },
    );
    database.close();
    return records.filter((record) =>
      record.prescription_id.startsWith("temporary-capture:"),
    ).length;
  });
}

async function syntheticClearJpeg(
  page: import("@playwright/test").Page,
): Promise<Buffer> {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Synthetic image canvas is unavailable.");
    for (let y = 0; y < canvas.height; y += 8) {
      for (let x = 0; x < canvas.width; x += 8) {
        context.fillStyle = (x + y) % 16 === 0 ? "#222222" : "#dddddd";
        context.fillRect(x, y, 8, 8);
      }
    }
    return canvas.toDataURL("image/jpeg", 0.9);
  });
  return Buffer.from(dataUrl.split(",")[1], "base64");
}

test("TEST-NETWORK-01: mock extraction sends requests only to this origin", async ({
  page,
}) => {
  const requestedOrigins = new Set<string>();
  page.on("request", (request) => {
    requestedOrigins.add(new URL(request.url()).origin);
  });
  await page.goto("/");
  await page.goto("/scan", { waitUntil: "domcontentloaded" });
  await page.getByLabel("گیلری سے تصویر منتخب کریں").setInputFiles({
    name: "synthetic.jpg",
    mimeType: "image/jpeg",
    buffer: await syntheticClearJpeg(page),
  });
  await expect(
    page.getByRole("button", { name: "معلومات نکالنا شروع کریں" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "معلومات نکالنا شروع کریں" }).click();
  await expect(page.locator("main .status-banner--danger")).toContainText(
    "دوا کی کوئی معلومات نہیں ملیں",
    { timeout: 20_000 },
  );

  const ownOrigin = new URL(page.url()).origin;
  expect([...requestedOrigins].length).toBeGreaterThan(0);
  expect([...requestedOrigins].every((origin) => origin === ownOrigin)).toBe(
    true,
  );
});

test("TEST-FR-02-OFFLINE: extraction announces the internet requirement", async ({
  page,
  context,
}) => {
  await page.goto("/scan");
  await expect(
    page.locator('input[aria-label="گیلری سے تصویر منتخب کریں"]'),
  ).toBeEnabled({ timeout: 15_000 });
  await page.getByLabel("گیلری سے تصویر منتخب کریں").setInputFiles({
    name: "synthetic.jpg",
    mimeType: "image/jpeg",
    buffer: await syntheticClearJpeg(page),
  });
  const startExtraction = page.getByRole("button", {
    name: "معلومات نکالنا شروع کریں",
  });
  await expect(startExtraction).toBeEnabled({ timeout: 15_000 });
  await context.setOffline(true);
  await startExtraction.click();
  await expect(
    page.getByText("اس مرحلے کے لیے انٹرنیٹ درکار ہے۔").first(),
  ).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    page.locator("main .status-banner--danger").getByRole("button"),
  ).toBeVisible();
});

test("the scan screen passes axe checks", async ({ page }) => {
  await page.goto("/scan");
  await expect(
    page.getByRole("heading", { name: "نسخہ اسکین کریں" }),
  ).toBeVisible();

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});

test("renders the first page of a PDF locally before extraction", async ({
  page,
}) => {
  const extractionRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/extract") {
      extractionRequests.push(request.url());
    }
  });
  await page.goto("/scan");
  await page.getByLabel("گیلری سے تصویر منتخب کریں").setInputFiles({
    name: "synthetic.pdf",
    mimeType: "application/pdf",
    buffer: syntheticPdf(),
  });

  await expect(
    page.getByRole("img", { name: "منتخب کردہ نسخے کی تصویر" }),
  ).toBeVisible({ timeout: 15_000 });
  expect(extractionRequests).toHaveLength(0);
});

test("the image stays local until extraction is explicitly started", async ({
  page,
}) => {
  const extractionRequests: string[] = [];
  let uploadedImageContainedExif = false;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/extract") {
      extractionRequests.push(request.url());
      uploadedImageContainedExif =
        request
          .postDataBuffer()
          ?.includes(Buffer.from([0x45, 0x78, 0x69, 0x66, 0x00, 0x00])) ??
        false;
    }
  });
  await page.goto("/scan");
  await expect(
    page.getByRole("heading", { name: "نسخہ اسکین کریں" }),
  ).toBeVisible();

  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Synthetic image canvas is unavailable.");
    for (let y = 0; y < canvas.height; y += 8) {
      for (let x = 0; x < canvas.width; x += 8) {
        context.fillStyle = (x + y) % 16 === 0 ? "#222222" : "#dddddd";
        context.fillRect(x, y, 8, 8);
      }
    }
    const encoded = canvas.toDataURL("image/jpeg", 0.9).split(",")[1];
    const imageBytes = Uint8Array.from(atob(encoded), (character) =>
      character.charCodeAt(0),
    );
    const exifSegment = Uint8Array.from([
      0xff, 0xe1, 0x00, 0x0a, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0, 0, 0, 0,
    ]);
    const withExif = new Uint8Array(imageBytes.length + exifSegment.length);
    withExif.set(imageBytes.slice(0, 2));
    withExif.set(exifSegment, 2);
    withExif.set(imageBytes.slice(2), exifSegment.length + 2);
    return btoa(String.fromCharCode(...withExif));
  });
  const image = Buffer.from(dataUrl, "base64");
  await page.getByLabel("کیمرہ کھولیں").setInputFiles({
    name: "synthetic.jpg",
    mimeType: "image/jpeg",
    buffer: image,
  });
  await expect(
    page.getByRole("img", { name: "منتخب کردہ نسخے کی تصویر" }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByRole("button", { name: "معلومات نکالنا شروع کریں" }),
  ).toBeEnabled();
  expect(extractionRequests).toHaveLength(0);

  const extractionRequest = page.waitForRequest(
    (request) => new URL(request.url()).pathname === "/api/extract",
  );
  await page.getByRole("button", { name: "معلومات نکالنا شروع کریں" }).click();
  await extractionRequest;
  await expect(
    page.getByText(
      "حفاظتی جانچ نہیں ہو سکی کیونکہ تصدیق شدہ طبی معلومات دستیاب نہیں ہیں",
    ),
  ).toBeVisible();
  expect(extractionRequests).toHaveLength(1);
  expect(uploadedImageContainedExif).toBe(false);
});

test("discarding a capture removes its temporary on-device image", async ({
  page,
}) => {
  await page.goto("/scan");
  await page.getByLabel("گیلری سے تصویر منتخب کریں").setInputFiles({
    name: "synthetic.pdf",
    mimeType: "application/pdf",
    buffer: syntheticPdf(),
  });
  await expect(
    page.getByRole("img", { name: "منتخب کردہ نسخے کی تصویر" }),
  ).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => temporaryCaptureCount(page)).toBe(1);

  await page.getByRole("button", { name: "دوبارہ تصویر لیں" }).click();

  await expect.poll(() => temporaryCaptureCount(page)).toBe(0);
});

test("a retake_photo extraction rejection deletes its temporary image", async ({
  page,
}) => {
  await page.route("**/api/extract", (route) =>
    route.fulfill({
      contentType: "text/event-stream",
      body: `event: error\ndata: ${JSON.stringify({ type: "error", code: "retake_photo", retryable: true })}\n\n`,
    }),
  );
  await page.goto("/scan");
  await page.getByLabel("گیلری سے تصویر منتخب کریں").setInputFiles({
    name: "synthetic.jpg",
    mimeType: "image/jpeg",
    buffer: await syntheticClearJpeg(page),
  });
  await expect(
    page.getByRole("img", { name: "منتخب کردہ نسخے کی تصویر" }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByRole("button", { name: "معلومات نکالنا شروع کریں" }),
  ).toBeEnabled({ timeout: 15_000 });
  await expect.poll(() => temporaryCaptureCount(page)).toBe(1);

  await page.getByRole("button", { name: "معلومات نکالنا شروع کریں" }).click();

  await expect(
    page.getByRole("alert").filter({
      hasText: "تصویر واضح طور پر پڑھی نہیں جا سکی۔ واضح تصویر دوبارہ لیں",
    }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByRole("img", { name: "منتخب کردہ نسخے کی تصویر" }),
  ).toHaveCount(0);
  await expect.poll(() => temporaryCaptureCount(page)).toBe(0);
});
