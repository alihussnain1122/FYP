import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const prescriptionId = "phase4-e2e-prescription";
const itemId = "phase4-e2e-item";
const alarmId = "phase4-e2e-alarm";

async function seedConfirmedPrescription(page: Page): Promise<void> {
  await page.evaluate(
    async ({
      prescriptionId: id,
      itemId: medicineItemId,
      alarmId: reminderId,
    }) => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("rehbar-e-sehat");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(
          ["prescription", "prescription_item", "alarm"],
          "readwrite",
        );
        transaction.objectStore("prescription").put({
          prescription_id: id,
          user_id: "local-user",
          captured_at: "2026-03-16T00:00:00.000Z",
          confirmed_at: "2026-03-16T00:00:00.000Z",
          doctor_name: null,
          image_blob: null,
          status: "confirmed",
          has_low_conf_fields: false,
          safety_status: "checked",
          safety_notice_acknowledged: false,
          safety_notice_spoken: false,
          demonstration: true,
        });
        transaction.objectStore("prescription_item").put({
          item_id: medicineItemId,
          prescription_id: id,
          medicine_id: null,
          medicine_name: "TestDrugA",
          salt: null,
          strength: "TEST_ONLY_STRENGTH",
          quantity: "TEST_ONLY_DOSE",
          frequency: "OD",
          food_timing: null,
          duration_days: 3,
          confidence: "high",
          field_confidence: {
            brand_name: "high",
            salt: "high",
            strength: "high",
            quantity: "high",
            frequency: "high",
            food_timing: "high",
            duration_days: "high",
          },
          verified_fields: [],
          user_verified: true,
          box_image_blob: null,
        });
        transaction.objectStore("alarm").put({
          alarm_id: reminderId,
          prescription_id: id,
          item_id: medicineItemId,
          box_id: null,
          alarm_time: "08:00",
          repeat_days: "daily",
          voice_text_ur: "TestDrugA",
          is_confirmed: true,
          is_active: true,
          start_date: "2026-03-16",
          end_date: "2026-03-18",
          timezone: "Asia/Karachi",
          next_fire_at: "2026-03-16T03:00:00.000Z",
          next_fire_reason: "dose",
          repeat_count: 0,
          last_triggered_at: null,
          box_image_blob: null,
        });
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
      database.close();
    },
    { prescriptionId, itemId, alarmId },
  );
}

async function installSpeechStubs(page: Page): Promise<void> {
  await page.addInitScript(() => {
    class TestRecognition {
      lang = "";
      interimResults = false;
      onresult:
        | ((event: {
            results: ArrayLike<ArrayLike<{ transcript: string }>>;
          }) => void)
        | null = null;
      onerror: ((event: { error: string }) => void) | null = null;
      onend: (() => void) | null = null;

      start() {
        window.setTimeout(() => {
          this.onresult?.({
            results: [
              [{ transcript: "When is TestDrugA in my saved schedule?" }],
            ],
          });
          this.onend?.();
        }, 0);
      }

      stop() {}
    }

    class TestUtterance {
      lang = "";
      rate = 1;
      onend: (() => void) | null = null;
      onerror: ((event: { error?: string }) => void) | null = null;

      constructor(public text: string) {}
    }

    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: TestRecognition,
    });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      configurable: true,
      value: TestUtterance,
    });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        speak: (utterance: TestUtterance) =>
          window.setTimeout(() => utterance.onend?.(), 0),
        cancel: () => undefined,
      },
    });
  });
}

test("TEST-FR-09: verify and attach a medicine-box photo", async ({
  page,
}, testInfo) => {
  await page.goto("/verify");
  await expect(
    page.getByText("ڈبہ چیک کرنے کے لیے پہلے مصدقہ نسخہ محفوظ کریں۔"),
  ).toBeVisible({ timeout: 15_000 });
  await seedConfirmedPrescription(page);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "دوائی کے ڈبے کی جانچ" }),
  ).toBeVisible();
  await page.route("**/api/verify", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        box_id: "phase4-e2e-box",
        match_status: "match",
        expiry_status: "valid",
        matched_item_id: itemId,
        brand_name: "TestDrugA",
        strength: "TEST_ONLY_STRENGTH",
        expiry_date: "2027-01-01",
      }),
    });
  });
  const pngDataUrl = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 32;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Synthetic image canvas is unavailable.");
    context.fillStyle = "#eeeeee";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = "#333333";
    context.strokeRect(4, 4, 24, 24);
    return canvas.toDataURL("image/png");
  });
  const png = Buffer.from(pngDataUrl.split(",")[1], "base64");
  await page.locator("#verify-image").setInputFiles({
    name: "synthetic-box.png",
    mimeType: "image/png",
    buffer: png,
  });
  await page.getByRole("button", { name: "ڈبہ چیک کریں" }).click();
  await expect(
    page.getByText("ڈبے کا نام اور طاقت محفوظ نسخے سے ملتے ہیں۔").first(),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /اس تصویر کو متعلقہ الارم کے ساتھ لگائیں/ })
    .click();
  await expect(
    page.getByText("تصویر متعلقہ الارم کے ساتھ لگا دی گئی۔"),
  ).toBeVisible();

  const persisted = await page.evaluate(async (reminderId) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("rehbar-e-sehat");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const result = await new Promise<{
      box: { match_status: string; image_blob: ArrayBuffer };
      alarm: { box_id: string | null; box_image_blob: ArrayBuffer | null };
    }>((resolve, reject) => {
      const transaction = database.transaction(
        ["medicine_box", "alarm"],
        "readonly",
      );
      const boxRequest = transaction.objectStore("medicine_box").getAll();
      const alarmRequest = transaction.objectStore("alarm").get(reminderId);
      let box: { match_status: string; image_blob: ArrayBuffer } | undefined;
      let alarm:
        | { box_id: string | null; box_image_blob: ArrayBuffer | null }
        | undefined;
      let loaded = 0;
      const complete = () => {
        loaded += 1;
        if (loaded === 2 && box && alarm) resolve({ box, alarm });
      };
      boxRequest.onsuccess = () => {
        box = boxRequest.result.find(
          (entry: { box_id: string }) => entry.box_id === "phase4-e2e-box",
        );
        complete();
      };
      alarmRequest.onsuccess = () => {
        alarm = alarmRequest.result;
        complete();
      };
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
    return {
      boxMatchStatus: result.box.match_status,
      boxImageBytes: result.box.image_blob.byteLength,
      alarmBoxId: result.alarm.box_id,
      alarmImageBytes: result.alarm.box_image_blob?.byteLength ?? 0,
    };
  }, alarmId);
  expect(persisted.boxMatchStatus).toBe("match");
  expect(persisted.boxImageBytes).toBeGreaterThan(0);
  expect(persisted.alarmBoxId).toBe("phase4-e2e-box");
  expect(persisted.alarmImageBytes).toBeGreaterThan(0);
  if (testInfo.project.name.startsWith("chromium")) {
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});

test("TEST-FR-10/INV-04/INV-05: grounded voice chat and independent alert", async ({
  page,
}, testInfo) => {
  await installSpeechStubs(page);
  await page.goto("/ask");
  await expect(
    page.getByText("میں صرف آپ کے محفوظ نسخوں کے بارے میں جواب دے سکتا ہوں۔"),
  ).toBeVisible();
  await seedConfirmedPrescription(page);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "محفوظ نسخوں کے بارے میں پوچھیں" }),
  ).toBeVisible();
  await expect(page.getByText("محفوظ نسخے لوڈ ہو رہے ہیں")).toBeHidden({
    timeout: 15_000,
  });
  let answerItemId = itemId;
  await page.route("**/api/chat", async (route) => {
    const request = route.request().postDataJSON() as {
      question: string;
      medicines: Array<{ item_id: string }>;
    };
    answerItemId = request.medicines[0]?.item_id ?? "";
    const redFlag = request.question.toLocaleLowerCase().includes("chest pain");
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        redFlag
          ? {
              answer: "I can only answer about your saved prescriptions.",
              used_item_ids: [],
              red_flag: true,
            }
          : {
              answer: "Your saved item is TestDrugA.",
              used_item_ids: [answerItemId],
              red_flag: false,
            },
      ),
    });
  });
  await page.getByRole("button", { name: "آواز سے سوال کہیں" }).click();
  await expect(page.getByText("Your saved item is TestDrugA.")).toBeVisible();
  await expect(page.getByRole("button", { name: "جواب سنیں" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  if (testInfo.project.name.startsWith("chromium")) {
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }

  await page.getByLabel("اپنا سوال لکھیں").fill("I have chest pain");
  await page.getByRole("button", { name: "سوال بھیجیں" }).click();
  await expect(page.getByRole("link", { name: /1122/ })).toHaveAttribute(
    "href",
    "tel:1122",
  );
});
