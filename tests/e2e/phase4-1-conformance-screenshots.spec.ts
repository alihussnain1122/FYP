import { expect, test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import type {
  AlarmRecord,
  PrescriptionItemRecord,
  PrescriptionRecord,
  SafetyWarningRecord,
} from "@/lib/storage/health-records";
import type { UserProfile } from "@/lib/storage/repositories";

const draftId = "phase41-conformance-draft";
const confirmedId = "phase41-conformance-confirmed";
const draftItemId = "phase41-conformance-draft-item";
const confirmedItemId = "phase41-conformance-confirmed-item";

async function seedConformanceData(page: Page): Promise<void> {
  const now = new Date();
  const karachiDate = new Date(now.getTime() + 5 * 60 * 60_000)
    .toISOString()
    .slice(0, 10);
  const endDate = new Date(
    Date.parse(`${karachiDate}T00:00:00.000Z`) + 10 * 86_400_000,
  )
    .toISOString()
    .slice(0, 10);
  const fieldConfidence: PrescriptionItemRecord["field_confidence"] = {
    brand_name: "low",
    salt: "high",
    strength: "high",
    quantity: "high",
    frequency: "high",
    food_timing: "high",
    duration_days: "high",
  };
  const makePrescription = (
    prescriptionId: string,
    status: PrescriptionRecord["status"],
  ): PrescriptionRecord => ({
    prescription_id: prescriptionId,
    user_id: "local-user",
    captured_at: now.toISOString(),
    confirmed_at: status === "confirmed" ? now.toISOString() : null,
    doctor_name: null,
    image_blob: null,
    status,
    has_low_conf_fields: status === "draft",
    safety_status: "not_checked",
    safety_notice_acknowledged: false,
    safety_notice_spoken: false,
    demonstration: true,
  });
  const makeItem = (
    itemId: string,
    prescriptionId: string,
    userVerified: boolean,
  ): PrescriptionItemRecord => ({
    item_id: itemId,
    prescription_id: prescriptionId,
    medicine_id: null,
    medicine_name: "TestDrugA",
    salt: "TEST_ONLY_SALT",
    strength: "TEST_ONLY_STRENGTH",
    quantity: "TEST_ONLY_DOSE",
    frequency: "OD",
    food_timing: null,
    duration_days: 5,
    confidence: "low",
    field_confidence: fieldConfidence,
    verified_fields: [],
    user_verified: userVerified,
    box_image_blob: null,
  });
  const warning: SafetyWarningRecord = {
    warning_id: "phase41-conformance-warning",
    prescription_id: draftId,
    warning_type: "unreadable_field",
    severity: "medium",
    message_ur: "مصنوعی آزمائشی انتباہ",
    message_en: "Synthetic test warning",
    user_acknowledged: false,
  };
  const profile: UserProfile = {
    user_id: "local-user",
    preferred_language: "ur",
    voice_speed: 1,
    numeral_style: "western",
    wake_time: "07:00",
    breakfast_time: "08:00",
    lunch_time: "13:00",
    dinner_time: "19:00",
    sleep_time: "22:00",
    alarm_repeat_interval_minutes: 5,
    created_at: now.toISOString(),
  };
  const alarm: AlarmRecord = {
    alarm_id: "phase41-conformance-alarm",
    prescription_id: confirmedId,
    item_id: confirmedItemId,
    box_id: null,
    alarm_time: "07:00",
    dose_slot: "morning",
    repeat_days: "daily",
    voice_text_ur: "مصنوعی آزمائشی یاد دہانی",
    is_confirmed: true,
    is_active: true,
    start_date: karachiDate,
    end_date: endDate,
    timezone: "Asia/Karachi",
    next_fire_at: new Date(Date.now() + 60 * 60_000).toISOString(),
    next_fire_reason: "dose",
    repeat_count: 0,
    last_triggered_at: null,
    box_image_blob: null,
  };

  await page.evaluate(
    async ({
      alarmRecord,
      confirmedItem,
      confirmedPrescription,
      draftItem,
      draftPrescription,
      profileRecord,
      warningRecord,
    }) => {
      const database = await new Promise<IDBDatabase>((resolveOpen, reject) => {
        const request = indexedDB.open("rehbar-e-sehat");
        request.onsuccess = () => resolveOpen(request.result);
        request.onerror = () => reject(request.error);
      });
      await new Promise<void>((resolveTransaction, reject) => {
        const transaction = database.transaction(
          [
            "user_profile",
            "prescription",
            "prescription_item",
            "safety_warning",
            "alarm",
          ],
          "readwrite",
        );
        transaction.objectStore("user_profile").put(profileRecord);
        transaction.objectStore("prescription").put(draftPrescription);
        transaction.objectStore("prescription").put(confirmedPrescription);
        transaction.objectStore("prescription_item").put(draftItem);
        transaction.objectStore("prescription_item").put(confirmedItem);
        transaction.objectStore("safety_warning").put(warningRecord);
        transaction.objectStore("alarm").put(alarmRecord);
        transaction.oncomplete = () => resolveTransaction();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
      database.close();
    },
    {
      alarmRecord: alarm,
      confirmedItem: makeItem(confirmedItemId, confirmedId, true),
      confirmedPrescription: makePrescription(confirmedId, "confirmed"),
      draftItem: makeItem(draftItemId, draftId, false),
      draftPrescription: makePrescription(draftId, "draft"),
      profileRecord: profile,
      warningRecord: warning,
    },
  );
}

async function selectLocale(page: Page, locale: "ur" | "en"): Promise<void> {
  await page.goto("/profile");
  if (locale === "en") {
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  } else {
    await expect(page.locator("html")).toHaveAttribute("lang", "ur");
  }
}

test("TEST-FYP-W03-W04-W06-CONFORMANCE: captures fixed wireframes in both locales", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-desktop");
  test.setTimeout(180_000);
  await mkdir(resolve("docs", "design", "phase4-1"), { recursive: true });
  await page.goto("/profile");
  await expect(
    page.getByRole("button", { name: "ترتیبات محفوظ کریں" }),
  ).toBeEnabled();
  await seedConformanceData(page);

  const screenRoutes = [
    { id: "W03-review", route: `/review/${draftId}` },
    {
      id: "W04-safety",
      route: `/safety?prescriptionId=${encodeURIComponent(draftId)}`,
    },
    { id: "W06-alarms", route: "/alarms" },
  ];
  const viewports = [{ width: 390, height: 844 }];

  for (const locale of ["ur", "en"] as const) {
    await selectLocale(page, locale);
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      for (const screen of screenRoutes) {
        await page.goto(screen.route);
        await page.evaluate(() => window.scrollTo(0, 0));
        await expect(page.getByRole("main")).toBeVisible();
        if (screen.id === "W03-review") {
          await expect(
            page.locator(`#${draftItemId}-brand_name`),
          ).toHaveAttribute("readonly", "");
        }
        if (screen.id === "W04-safety") {
          await expect(
            page.getByRole("heading", {
              name: locale === "ur" ? "حفاظتی جائزہ" : "Safety review",
            }),
          ).toBeVisible();
          await expect(page.getByRole("listitem")).toHaveCount(3);
        }
        if (screen.id === "W06-alarms") {
          await expect(page.getByText("TestDrugA").first()).toBeVisible();
        }
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({
          path: resolve(
            "docs",
            "design",
            "phase4-1",
            `${screen.id}-${locale}-${viewport.width}x${viewport.height}.png`,
          ),
        });
        await page.screenshot({
          path: resolve(
            "docs",
            "design",
            "conformance",
            `${screen.id.replace("-review", "").replace("-safety", "").replace("-alarms", "")}-implementation-${locale}-${viewport.width}x${viewport.height}.png`,
          ),
        });
        if (screen.id === "W03-review") {
          await page
            .getByRole("button", {
              name: locale === "ur" ? "تفصیلات میں ترمیم کریں" : "Edit details",
            })
            .click();
          await expect(
            page.locator(`#${draftItemId}-brand_name`),
          ).not.toHaveAttribute("readonly", "");
          await page
            .getByRole("button", {
              name: locale === "ur" ? "ترمیم مکمل کریں" : "Finish editing",
            })
            .click();
        }
      }
    }
  }
});

test("anchor changes require approval and update only confirmed alarm times", async ({
  page,
}) => {
  await page.goto("/profile");
  await expect(
    page.getByRole("button", { name: "ترتیبات محفوظ کریں" }),
  ).toBeEnabled();
  await seedConformanceData(page);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "ترتیبات محفوظ کریں" }),
  ).toBeEnabled();

  await page.locator("#profile-wake-time").fill("08:00");
  await page.getByRole("button", { name: "ترتیبات محفوظ کریں" }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("heading", { name: "الارم کے اوقات تبدیل کریں؟" }),
  ).toBeVisible();
  await expect(dialog).toContainText("TestDrugA: 07:00 سے 08:00");
  await dialog.getByRole("button", { name: "تصدیق کریں" }).click();

  await expect(dialog).toBeHidden();
  const alarmTime = await page.evaluate(
    () =>
      new Promise<string>((resolveRead, reject) => {
        const request = indexedDB.open("rehbar-e-sehat");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const database = request.result;
          const read = database
            .transaction("alarm", "readonly")
            .objectStore("alarm")
            .get("phase41-conformance-alarm");
          read.onsuccess = () => {
            database.close();
            resolveRead(read.result.alarm_time);
          };
          read.onerror = () => reject(read.error);
        };
      }),
  );
  expect(alarmTime).toBe("08:00");
});
