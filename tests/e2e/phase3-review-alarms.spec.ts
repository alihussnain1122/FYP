import AxeBuilder from "@axe-core/playwright";
import { resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import type {
  AlarmRecord,
  AlarmLogRecord,
  PrescriptionItemRecord,
  PrescriptionRecord,
  SafetyWarningRecord,
} from "@/lib/storage/health-records";

const prescriptionId = "phase3-e2e-prescription";
const itemId = "phase3-e2e-item";
const warningId = "phase3-e2e-warning";

async function seedDraft(page: Page) {
  const fieldConfidence: PrescriptionItemRecord["field_confidence"] = {
    brand_name: "low",
    salt: "high",
    strength: "high",
    quantity: "high",
    frequency: "high",
    food_timing: "high",
    duration_days: "high",
  };
  const prescription: PrescriptionRecord = {
    prescription_id: prescriptionId,
    user_id: "local-user",
    captured_at: new Date().toISOString(),
    confirmed_at: null,
    doctor_name: null,
    image_blob: null,
    status: "draft",
    has_low_conf_fields: true,
    safety_status: "not_checked",
    safety_notice_acknowledged: false,
    safety_notice_spoken: false,
    demonstration: true,
  };
  const item: PrescriptionItemRecord = {
    item_id: itemId,
    prescription_id: prescriptionId,
    medicine_id: null,
    medicine_name: "TestDrugA",
    salt: "TEST_ONLY_SALT",
    strength: "TEST_ONLY_STRENGTH",
    quantity: "TEST_ONLY_DOSE",
    frequency: "OD",
    food_timing: null,
    duration_days: 3,
    confidence: "low",
    field_confidence: fieldConfidence,
    verified_fields: [],
    user_verified: false,
    box_image_blob: null,
  };
  const warning: SafetyWarningRecord = {
    warning_id: warningId,
    prescription_id: prescriptionId,
    warning_type: "unreadable_field",
    severity: "high",
    message_ur: "مصنوعی آزمائشی انتباہ",
    message_en: "Synthetic test warning",
    user_acknowledged: false,
  };

  await page.evaluate(
    async ({ prescriptionRecord, itemRecord, warningRecord }) => {
      const database = await new Promise<IDBDatabase>((resolveOpen, reject) => {
        const request = indexedDB.open("rehbar-e-sehat");
        request.onsuccess = () => resolveOpen(request.result);
        request.onerror = () => reject(request.error);
      });
      await new Promise<void>((resolveTransaction, reject) => {
        const transaction = database.transaction(
          ["prescription", "prescription_item", "safety_warning"],
          "readwrite",
        );
        transaction.objectStore("prescription").put(prescriptionRecord);
        transaction.objectStore("prescription_item").put(itemRecord);
        transaction.objectStore("safety_warning").put(warningRecord);
        transaction.oncomplete = () => resolveTransaction();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
      database.close();
    },
    {
      prescriptionRecord: prescription,
      itemRecord: item,
      warningRecord: warning,
    },
  );
}

async function seedConfirmedAlarm(
  page: Page,
  nextFireAt: string,
): Promise<void> {
  await page.goto("/");
  await expect(page.getByRole("main")).toBeVisible();
  await page.waitForFunction(
    () =>
      new Promise<boolean>((resolve) => {
        const request = indexedDB.open("rehbar-e-sehat");
        request.onsuccess = () => {
          const database = request.result;
          const ready =
            database.objectStoreNames.contains("prescription") &&
            database.objectStoreNames.contains("prescription_item") &&
            database.objectStoreNames.contains("alarm") &&
            database.objectStoreNames.contains("alarm_log");
          database.close();
          resolve(ready);
        };
        request.onerror = () => resolve(false);
      }),
    undefined,
    { timeout: 15_000, polling: 100 },
  );
  const prescription: PrescriptionRecord = {
    prescription_id: "phase41-resume-prescription",
    user_id: "local-user",
    captured_at: "2026-03-16T02:00:00.000Z",
    confirmed_at: "2026-03-16T02:05:00.000Z",
    doctor_name: null,
    image_blob: null,
    status: "confirmed",
    has_low_conf_fields: false,
    safety_status: "not_checked",
    safety_notice_acknowledged: true,
    safety_notice_spoken: true,
    demonstration: true,
  };
  const item: PrescriptionItemRecord = {
    item_id: "phase41-resume-item",
    prescription_id: prescription.prescription_id,
    medicine_id: null,
    medicine_name: "TestDrugA",
    salt: "TEST_ONLY_SALT",
    strength: "TEST_ONLY_STRENGTH",
    quantity: "TEST_ONLY_DOSE",
    frequency: "OD",
    food_timing: null,
    duration_days: 5,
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
  };
  const alarm: AlarmRecord = {
    alarm_id: "phase41-resume-alarm",
    prescription_id: prescription.prescription_id,
    item_id: item.item_id,
    box_id: null,
    alarm_time: "08:00",
    dose_slot: "morning",
    repeat_days: "daily",
    voice_text_ur: "مصنوعی آزمائشی یاد دہانی",
    is_confirmed: true,
    is_active: true,
    start_date: "2026-03-16",
    end_date: "2026-03-20",
    timezone: "Asia/Karachi",
    next_fire_at: nextFireAt,
    next_fire_reason: "dose",
    repeat_count: 0,
    last_triggered_at: null,
    box_image_blob: null,
  };
  await page.evaluate(
    async ({ prescriptionRecord, itemRecord, alarmRecord }) => {
      const database = await new Promise<IDBDatabase>((resolveOpen, reject) => {
        const request = indexedDB.open("rehbar-e-sehat");
        request.onsuccess = () => resolveOpen(request.result);
        request.onerror = () => reject(request.error);
      });
      await new Promise<void>((resolveTransaction, reject) => {
        const transaction = database.transaction(
          ["prescription", "prescription_item", "alarm"],
          "readwrite",
        );
        transaction.objectStore("prescription").put(prescriptionRecord);
        transaction.objectStore("prescription_item").put(itemRecord);
        transaction.objectStore("alarm").put(alarmRecord);
        transaction.oncomplete = () => resolveTransaction();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
      database.close();
    },
    {
      prescriptionRecord: prescription,
      itemRecord: item,
      alarmRecord: alarm,
    },
  );
}

async function readAlarm(page: Page): Promise<AlarmRecord> {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolveOpen, reject) => {
      const request = indexedDB.open("rehbar-e-sehat");
      request.onsuccess = () => resolveOpen(request.result);
      request.onerror = () => reject(request.error);
    });
    const alarm = await new Promise<AlarmRecord>((resolveAlarm, reject) => {
      const transaction = database.transaction("alarm", "readonly");
      const request = transaction.objectStore("alarm").getAll();
      request.onsuccess = () => {
        const found = request.result.find(
          (record: AlarmRecord) =>
            record.prescription_id === "phase3-e2e-prescription",
        );
        if (found) resolveAlarm(found);
        else reject(new Error("The confirmed prescription has no alarm."));
      };
      request.onerror = () => reject(request.error);
    });
    database.close();
    return alarm;
  });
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
            results: [[{ transcript: "TestDrugVoice" }]],
          });
          this.onend?.();
        }, 0);
      }

      stop() {}
    }

    class TestUtterance {
      text: string;
      lang = "";
      rate = 1;
      onend: (() => void) | null = null;
      onerror: ((event: { error?: string }) => void) | null = null;

      constructor(text: string) {
        this.text = text;
      }
    }
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      configurable: true,
      value: TestUtterance,
    });
    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: TestRecognition,
    });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        speak: (utterance: TestUtterance) =>
          window.setTimeout(() => utterance.onend?.(), 0),
        cancel: () => undefined,
        getVoices: () => [
          { name: "Synthetic Urdu", lang: "ur-PK" },
          { name: "Synthetic English", lang: "en-US" },
        ],
      },
    });
  });
}

test("TEST-FR-08-PROD-HIDDEN: confirmed alarm fires with hidden visibility", async ({
  page,
}, testInfo) => {
  test.skip(process.env.PLAYWRIGHT_PRODUCTION_PWA !== "1");
  test.skip(
    process.platform === "win32" && testInfo.project.name.startsWith("webkit"),
    "Windows Playwright WebKit does not reliably initialize IndexedDB/fake-clock alarm state in this production harness; verify hidden-visibility alarm behavior on real iPhone Safari.",
  );
  await page.clock.install({
    time: new Date("2026-03-16T02:59:00.000Z"),
  });
  await installSpeechStubs(page);
  await page.goto("/");
  await expect(page.getByRole("main")).toBeVisible();
  await seedConfirmedAlarm(page, "2026-03-16T03:00:00.000Z");
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.runFor(60_000);
  await expect(
    page.getByRole("dialog", { name: "دوائی کا وقت" }),
  ).toBeVisible();
  await expect(
    page.getByRole("dialog").getByRole("heading", { name: "TestDrugA" }),
  ).toBeVisible();
});

test("TEST-FR-08-PROD-RESUME: overdue alarm fires when the app resumes", async ({
  page,
  context,
}, testInfo) => {
  test.skip(process.env.PLAYWRIGHT_PRODUCTION_PWA !== "1");
  test.skip(
    process.platform === "win32" && testInfo.project.name.startsWith("webkit"),
    "Windows Playwright WebKit does not reliably initialize IndexedDB or preserve fake-clock state across resume in this production harness; verify resume alarm behavior on real iPhone Safari.",
  );
  await page.clock.install({
    time: new Date("2026-03-16T02:59:00.000Z"),
  });
  await page.goto("/");
  await expect(page.getByRole("main")).toBeVisible();
  await seedConfirmedAlarm(page, "2026-03-16T03:00:00.000Z");
  await page.close();

  const resumedPage = await context.newPage();
  await resumedPage.clock.install({
    time: new Date("2026-03-16T03:01:00.000Z"),
  });
  await installSpeechStubs(resumedPage);
  await resumedPage.goto("/");
  await expect(
    resumedPage.getByRole("dialog", { name: "دوائی کا وقت" }),
  ).toBeVisible();
  await expect(
    resumedPage.getByRole("dialog").getByRole("heading", { name: "TestDrugA" }),
  ).toBeVisible();
});

test("TEST-FR-04/06/07/08/12, TEST-FR-08-PROD-SCHEDULER: create and respond to alarms", async ({
  page,
}, testInfo) => {
  test.setTimeout(90_000);
  test.skip(
    process.platform === "win32" && testInfo.project.name.startsWith("webkit"),
    "Windows Playwright WebKit does not reliably initialize IndexedDB for this production alarm/safety journey; verify the complete alarm journey on real iPhone Safari.",
  );
  await page.clock.install({
    time: new Date("2026-03-16T02:59:00.000Z"),
  });
  await installSpeechStubs(page);
  await page.goto("/prescriptions");
  await expect(page.locator("html")).toHaveAttribute("lang", "ur");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByText("محفوظ نسخے لوڈ ہو رہے ہیں")).toBeHidden({
    timeout: 15_000,
  });
  await expect(
    page.getByText("آپ کے محفوظ نسخے یہاں نظر آئیں گے"),
  ).toBeVisible();
  await seedDraft(page);
  await page.goto(`/review/${prescriptionId}`);
  await expect(
    page.getByRole("heading", { name: "نسخے کی تفصیلات" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "حفاظتی جانچ نہیں ہو سکی کیونکہ تصدیق شدہ طبی معلومات دستیاب نہیں ہیں",
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "تفصیلات میں ترمیم کریں" }).click();

  if (testInfo.project.name === "chromium-desktop") {
    const screenshots = [
      { width: 360, height: 640, name: "review-360x640.png" },
      { width: 390, height: 844, name: "review-390x844.png" },
      { width: 430, height: 932, name: "review-430x932.png" },
    ];
    for (const screenshot of screenshots) {
      await page.setViewportSize({
        width: screenshot.width,
        height: screenshot.height,
      });
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(
        page.getByRole("heading", { name: "نسخے کی تفصیلات" }),
      ).toBeInViewport();
      await page.screenshot({
        fullPage: false,
        path: resolve("docs", "design", "phase3", screenshot.name),
      });
    }
  }

  if (testInfo.project.name.startsWith("chromium")) {
    const reviewAxe = await new AxeBuilder({ page }).analyze();
    expect(reviewAxe.violations).toEqual([]);
  }

  await page.getByRole("button", { name: "معلومات سنیں" }).click();
  await page.clock.runFor(5_000);
  await page.getByLabel("میں نے اس خانے کی تصدیق کر لی ہے").check();
  await page.getByRole("button", { name: "ترمیم مکمل کریں" }).click();
  await page.getByRole("button", { name: "میں نے انتباہ سن لیا ہے" }).click();
  await page
    .getByRole("button", { name: "میں نے حفاظتی اطلاع سن لی ہے" })
    .click();
  await expect(page.getByRole("button", { name: "تصدیق کریں" })).toBeEnabled();
  await page.getByRole("button", { name: "تصدیق کریں" }).click();

  await expect(page).toHaveURL(
    new RegExp(`/alarms/create/${prescriptionId}$`),
    { timeout: 15_000 },
  );
  await expect(
    page.getByText("حفاظتی جانچ نہیں ہو سکی", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("جاگنے کا وقت").fill("08:00");
  await page.getByLabel("ناشتے کا وقت").fill("08:00");
  await page.getByLabel("دوپہر کے کھانے کا وقت").fill("12:00");
  await page.getByLabel("رات کے کھانے کا وقت").fill("18:00");
  await page.getByLabel("سونے کا وقت").fill("22:00");
  await page.getByRole("button", { name: "اوقات بنائیں" }).click();
  await expect(page.getByLabel("صبح")).toHaveValue("08:00");
  await page.getByRole("button", { name: "الارم محفوظ کریں" }).click();
  await expect(page).toHaveURL(/\/alarms$/);
  await expect(
    page.getByRole("heading", { name: "دوائی کے الارم" }),
  ).toBeVisible();

  const savedPrescription = await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolveOpen, reject) => {
      const request = indexedDB.open("rehbar-e-sehat");
      request.onsuccess = () => resolveOpen(request.result);
      request.onerror = () => reject(request.error);
    });
    const result = await new Promise<PrescriptionRecord>(
      (resolveRecord, reject) => {
        const transaction = database.transaction("prescription", "readonly");
        const request = transaction
          .objectStore("prescription")
          .get("phase3-e2e-prescription");
        request.onsuccess = () => resolveRecord(request.result);
        request.onerror = () => reject(request.error);
      },
    );
    database.close();
    return result;
  });
  expect(savedPrescription.status).toBe("confirmed");
  expect(savedPrescription.safety_status).toBe("not_checked");
  expect(savedPrescription.safety_notice_acknowledged).toBe(true);

  const alarm = await readAlarm(page);
  expect(alarm.next_fire_at).toBe("2026-03-16T03:00:00.000Z");
  await page.clock.runFor(60_000);
  await expect(
    page.getByRole("heading", { name: "دوائی کا وقت" }),
  ).toBeVisible();
  await expect(
    page.getByRole("dialog", { name: "دوائی کا وقت" }).getByRole("heading", {
      name: "TestDrugA",
    }),
  ).toBeVisible();

  if (testInfo.project.name.startsWith("chromium")) {
    const ringAxe = await new AxeBuilder({ page }).analyze();
    expect(ringAxe.violations).toEqual([]);
  }

  if (testInfo.project.name === "chromium-desktop") {
    const screenshots = [
      { width: 360, height: 640, name: "alarm-ring-360x640.png" },
      { width: 390, height: 844, name: "alarm-ring-390x844.png" },
      { width: 430, height: 932, name: "alarm-ring-430x932.png" },
    ];
    for (const screenshot of screenshots) {
      await page.setViewportSize({
        width: screenshot.width,
        height: screenshot.height,
      });
      await expect(
        page.getByRole("button", { name: "لی لی" }),
      ).toBeInViewport();
      await expect(
        page.getByRole("button", { name: /10 منٹ بعد یاد دلائیں/ }),
      ).toBeInViewport();
      await page.screenshot({
        fullPage: false,
        path: resolve("docs", "design", "phase3", screenshot.name),
      });
    }
  }

  await page.getByRole("button", { name: "لی لی" }).click();
  await expect(page).toHaveURL(/\/alarms$/, { timeout: 15_000 });
  const loggedActions = await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolveOpen, reject) => {
      const request = indexedDB.open("rehbar-e-sehat");
      request.onsuccess = () => resolveOpen(request.result);
      request.onerror = () => reject(request.error);
    });
    const actions = await new Promise<AlarmLogRecord[]>(
      (resolveRows, reject) => {
        const transaction = database.transaction("alarm_log", "readonly");
        const request = transaction.objectStore("alarm_log").getAll();
        request.onsuccess = () => resolveRows(request.result);
        request.onerror = () => reject(request.error);
      },
    );
    database.close();
    return actions;
  });
  expect(loggedActions).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        alarm_id: alarm.alarm_id,
        user_action: "taken",
      }),
    ]),
  );

  const activeToggle = page.getByRole("checkbox");
  await expect(activeToggle).toBeChecked();
  await activeToggle.click();
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await expect(page.getByText("غیر فعال")).toBeVisible();
  await page.getByRole("button", { name: "وقت تبدیل کریں" }).click();
  await page.getByLabel("وقت تبدیل کریں").fill("08:00");
  await page.getByRole("button", { name: "وقت محفوظ کریں" }).click();
  await expect(page.getByText("08:00", { exact: true })).toBeVisible();
  await expect(page.getByRole("checkbox")).not.toBeChecked();

  await page.goto("/prescriptions");
  await page.getByLabel("نسخے تلاش کریں").fill("TestDrugA");
  await expect(page.getByText("TestDrugA", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "تفصیلات" }).click();
  await expect(page.getByText("حفاظتی جانچ نہیں کی گئی۔")).toBeVisible();
  await page.getByRole("link", { name: "محفوظ نسخوں پر واپس جائیں" }).click();
  await page.getByLabel("نسخے تلاش کریں").fill("TestDrugA");
  await page.getByRole("button", { name: "حذف کریں" }).click();
  await expect(
    page.getByRole("heading", { name: "کیا یہ نسخہ حذف کریں؟" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "نسخہ حذف کریں" }).click();
  await expect(
    page.getByText("آپ کے محفوظ نسخے یہاں نظر آئیں گے"),
  ).toBeVisible();
});

test("TEST-FR-04-VOICE: voice field edits stale the safety result", async ({
  page,
}, testInfo) => {
  test.setTimeout(60_000);
  test.skip(
    process.platform === "win32" && testInfo.project.name.startsWith("webkit"),
    "Windows Playwright WebKit does not reliably initialize IndexedDB or fake speech state for this production review/voice journey; verify it on real iPhone Safari.",
  );
  await installSpeechStubs(page);
  await page.goto("/prescriptions");
  await expect(page.getByText("محفوظ نسخے لوڈ ہو رہے ہیں")).toBeHidden({
    timeout: 15_000,
  });
  await expect(
    page.getByText("آپ کے محفوظ نسخے یہاں نظر آئیں گے"),
  ).toBeVisible();
  await seedDraft(page);
  await page.goto(`/review/${prescriptionId}`);
  await expect(
    page.getByRole("heading", { name: "نسخے کی تفصیلات" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "تفصیلات میں ترمیم کریں" }).click();
  await page
    .getByRole("button", { name: "آواز سے ترمیم کریں" })
    .first()
    .click();
  await expect(page.locator(`#${itemId}-brand_name`)).toHaveValue(
    "TestDrugVoice",
  );
  await expect(
    page.getByText(
      "معلومات تبدیل ہوئی ہیں۔ تصدیق سے پہلے حفاظتی جانچ دوبارہ کریں۔",
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "حفاظتی جانچ دوبارہ کریں" }).click();
  await expect(
    page.getByText(
      "حفاظتی جانچ نہیں ہو سکی کیونکہ تصدیق شدہ طبی معلومات دستیاب نہیں ہیں",
    ),
  ).toBeVisible();
});
