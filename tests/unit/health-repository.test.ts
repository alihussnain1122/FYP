// @vitest-environment node

import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";
import { AlarmRepository } from "@/lib/alarms/alarm-repository";
import { createAlarmsFromConfirmedSchedule } from "@/lib/review/confirm-schedule";
import { MedicationSchedule } from "@/lib/review/medication-schedule";
import type {
  PrescriptionItemRecord,
  SafetyWarningRecord,
} from "@/lib/storage/health-records";
import { createDatabase } from "@/lib/storage/database";
import { HealthRepository } from "@/lib/storage/health-repository";
import { ProfileRepository } from "@/lib/storage/repositories";

const databaseName = "rehbar-phase-3-test";
let factory: IDBFactory;

function makeItem(
  overrides: Partial<PrescriptionItemRecord> = {},
): PrescriptionItemRecord {
  return {
    item_id: "item-1",
    prescription_id: "prescription-1",
    medicine_id: null,
    medicine_name: "TestDrugA",
    salt: null,
    strength: null,
    quantity: "1",
    frequency: "OD",
    food_timing: null,
    duration_days: 3,
    confidence: "low",
    field_confidence: {
      brand_name: "low",
      salt: "high",
      strength: "high",
      quantity: "high",
      frequency: "high",
      food_timing: "high",
      duration_days: "high",
    },
    verified_fields: [],
    user_verified: false,
    box_image_blob: null,
    ...overrides,
  };
}

function makeWarning(): SafetyWarningRecord {
  return {
    warning_id: "warning-1",
    prescription_id: "prescription-1",
    warning_type: "unreadable_field",
    severity: "high",
    message_ur: "Test warning",
    message_en: "Test warning",
    user_acknowledged: false,
  };
}

async function removeDatabase(): Promise<void> {
  const request = factory.deleteDatabase(databaseName);
  await new Promise<void>((resolve, reject) => {
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

afterEach(async () => {
  await removeDatabase();
});

describe("prescription review and atomic local storage", () => {
  it("uses the saved profile repeat interval during alarm reconciliation", async () => {
    factory = new IDBFactory();
    const profileRepository = new ProfileRepository(factory, databaseName);
    await profileRepository.saveSettings({
      alarm_repeat_interval_minutes: 12,
    });
    const database = await createDatabase(factory, databaseName);
    const now = Date.parse("2026-03-16T04:00:00.000Z");
    const alarm = {
      alarm_id: "alarm-repeat-profile",
      prescription_id: "prescription-repeat-profile",
      item_id: "item-repeat-profile",
      box_id: null,
      alarm_time: "09:00",
      repeat_days: "daily" as const,
      voice_text_ur: "Test-only reminder",
      is_confirmed: true as const,
      is_active: true,
      start_date: "2026-03-16",
      end_date: "2026-03-16",
      timezone: "Asia/Karachi" as const,
      next_fire_at: new Date(now).toISOString(),
      next_fire_reason: "response_timeout" as const,
      repeat_count: 0,
      last_triggered_at: new Date(now - 1).toISOString(),
      box_image_blob: null,
    };
    const seed = database.transaction("alarm", "readwrite");
    seed.objectStore("alarm").put(alarm);
    await new Promise<void>((resolve, reject) => {
      seed.oncomplete = () => resolve();
      seed.onerror = () => reject(seed.error);
      seed.onabort = () => reject(seed.error);
    });
    database.close();

    await new AlarmRepository(factory, databaseName).reconcileDue(now);

    const check = await createDatabase(factory, databaseName);
    const nextFireAt = await new Promise<string>((resolve, reject) => {
      const request = check
        .transaction("alarm", "readonly")
        .objectStore("alarm")
        .get(alarm.alarm_id);
      request.onsuccess = () => resolve(request.result.next_fire_at);
      request.onerror = () => reject(request.error);
    });
    check.close();
    expect(Date.parse(nextFireAt)).toBe(now + 12 * 60_000);
  });

  it("migrates a partially populated version-3 database without dropping stores", async () => {
    factory = new IDBFactory();
    const oldRequest = factory.open(databaseName, 3);
    await new Promise<void>((resolve, reject) => {
      oldRequest.onupgradeneeded = () => {
        oldRequest.result.createObjectStore("user_profile", {
          keyPath: "user_id",
        });
      };
      oldRequest.onsuccess = () => {
        oldRequest.result.close();
        resolve();
      };
      oldRequest.onerror = () => reject(oldRequest.error);
    });

    const repository = new HealthRepository(factory, databaseName);
    expect(await repository.listConfirmed()).toEqual([]);
    const database = await createDatabase(factory, databaseName);
    expect(Array.from(database.objectStoreNames)).toEqual(
      expect.arrayContaining([
        "prescription",
        "prescription_item",
        "safety_warning",
        "alarm",
        "alarm_log",
      ]),
    );
    const transaction = database.transaction(
      [
        "prescription",
        "prescription_item",
        "safety_warning",
        "alarm",
        "alarm_log",
        "chat_message",
      ],
      "readonly",
    );
    expect(
      Array.from(transaction.objectStore("prescription").indexNames),
    ).toEqual(expect.arrayContaining(["status", "captured_at"]));
    expect(
      Array.from(transaction.objectStore("prescription_item").indexNames),
    ).toContain("prescription_id");
    expect(
      Array.from(transaction.objectStore("safety_warning").indexNames),
    ).toContain("prescription_id");
    expect(Array.from(transaction.objectStore("alarm").indexNames)).toEqual(
      expect.arrayContaining([
        "alarm_time",
        "is_active",
        "prescription_id",
        "next_fire_at",
      ]),
    );
    expect(
      Array.from(transaction.objectStore("alarm_log").indexNames),
    ).toContain("alarm_id");
    expect(
      Array.from(transaction.objectStore("chat_message").indexNames),
    ).toContain("created_at");
    database.close();
  });

  it("keeps not_checked persistent and requires spoken plus tapped acknowledgement", async () => {
    factory = new IDBFactory();
    const repository = new HealthRepository(factory, databaseName);
    const item = makeItem();
    const warning = makeWarning();
    await repository.createDraft({
      prescriptionId: "prescription-1",
      capturedAt: "2026-03-16T00:00:00.000Z",
      doctorName: null,
      image: new Blob([Uint8Array.from([1, 2, 3])], { type: "image/jpeg" }),
      safetyStatus: "not_checked",
      demonstration: false,
      items: [item],
      warnings: [warning],
    });

    const schedule = new MedicationSchedule(repository);
    const reviewedItem: PrescriptionItemRecord = {
      ...item,
      verified_fields: item.verified_fields.concat("brand_name"),
    };
    const command = {
      prescriptionId: "prescription-1",
      items: [reviewedItem],
      warnings: [warning],
      spokenWarningIds: ["warning-1"],
      acknowledgedWarningIds: ["warning-1"],
      safetyNoticeShown: true,
      safetyNoticeSpoken: true,
      safetyNoticeAcknowledged: false,
      confirmedAt: "2026-03-16T00:05:00.000Z",
    };
    await expect(schedule.confirmSchedule(command)).rejects.toThrow(
      /shown, spoken, and acknowledged/,
    );

    await schedule.confirmSchedule({
      ...command,
      safetyNoticeAcknowledged: true,
    });
    const saved = await repository.getPrescription("prescription-1");
    expect(saved?.prescription.status).toBe("confirmed");
    expect(saved?.prescription.safety_status).toBe("not_checked");
    expect(saved?.prescription.safety_notice_acknowledged).toBe(true);
    expect(saved?.prescription.safety_notice_spoken).toBe(true);
    expect(saved?.warnings[0]?.user_acknowledged).toBe(true);
    expect(saved?.items[0]?.user_verified).toBe(true);
  });

  it("cannot create alarms before confirmation and stores them only with verified schedule items", async () => {
    factory = new IDBFactory();
    const repository = new HealthRepository(factory, databaseName);
    const alarmRepository = new AlarmRepository(factory, databaseName);
    const item = makeItem({
      field_confidence: {
        brand_name: "high",
        salt: "high",
        strength: "high",
        quantity: "high",
        frequency: "high",
        food_timing: "high",
        duration_days: "high",
      },
    });
    await repository.createDraft({
      prescriptionId: "prescription-1",
      capturedAt: "2026-03-16T00:00:00.000Z",
      doctorName: null,
      image: null,
      safetyStatus: "checked",
      demonstration: true,
      items: [item],
      warnings: [],
    });

    await expect(
      alarmRepository.createFromConfirmedPrescription("prescription-1", []),
    ).rejects.toThrow(/confirmed schedule/);
    expect(await alarmRepository.listWithItems()).toEqual([]);

    await new MedicationSchedule(repository).confirmSchedule({
      prescriptionId: "prescription-1",
      items: [item],
      warnings: [],
      spokenWarningIds: [],
      acknowledgedWarningIds: [],
      safetyNoticeShown: false,
      safetyNoticeSpoken: false,
      safetyNoticeAcknowledged: false,
      confirmedAt: "2026-03-16T00:01:00.000Z",
    });

    const alarms = await createAlarmsFromConfirmedSchedule({
      prescriptionId: "prescription-1",
      plans: [{ itemId: "item-1", times: ["09:00"], boxImage: null }],
      now: Date.parse("2026-03-16T03:00:00.000Z"),
      healthRepository: repository,
      alarmRepository,
    });
    expect(alarms).toHaveLength(1);
    const [createdAlarm] = alarms;
    if (!createdAlarm) throw new Error("The confirmed schedule has no alarm.");
    expect(createdAlarm.is_confirmed).toBe(true);
    expect(
      (await alarmRepository.listWithItems()).map(({ alarm }) => alarm),
    ).toEqual(alarms);
    const due = await alarmRepository.reconcileDue(
      Date.parse("2026-03-16T04:00:00.000Z"),
    );
    expect(due.ring).toHaveLength(1);
    expect(due.logs).toEqual([]);
    await alarmRepository.recordAction(
      createdAlarm.alarm_id,
      "snoozed",
      Date.parse("2026-03-16T04:00:00.000Z"),
    );
    await expect(
      alarmRepository.recordAction(
        createdAlarm.alarm_id,
        "taken",
        Date.parse("2026-03-16T04:01:00.000Z"),
      ),
    ).rejects.toThrow(/active ring/);
    expect(
      (await repository.getAlarmLogs(createdAlarm.alarm_id))[0]?.user_action,
    ).toBe("snoozed");
  });

  it("deletes rejected draft image bytes and related items", async () => {
    factory = new IDBFactory();
    const repository = new HealthRepository(factory, databaseName);
    await repository.createDraft({
      prescriptionId: "prescription-rejected",
      capturedAt: "2026-03-16T00:00:00.000Z",
      doctorName: null,
      image: new Blob([Uint8Array.from([9, 8, 7])], { type: "image/jpeg" }),
      safetyStatus: "checked",
      demonstration: false,
      items: [
        makeItem({
          item_id: "rejected-item",
          prescription_id: "prescription-rejected",
        }),
      ],
      warnings: [],
    });
    await repository.rejectDraft("prescription-rejected");
    expect(
      await repository.getPrescription("prescription-rejected"),
    ).toBeNull();
  });

  it("deletes a confirmed prescription and all linked records without orphans", async () => {
    factory = new IDBFactory();
    const repository = new HealthRepository(factory, databaseName);
    const alarmRepository = new AlarmRepository(factory, databaseName);
    const item = makeItem({
      field_confidence: {
        brand_name: "high",
        salt: "high",
        strength: "high",
        quantity: "high",
        frequency: "high",
        food_timing: "high",
        duration_days: "high",
      },
    });
    await repository.createDraft({
      prescriptionId: "prescription-delete",
      capturedAt: "2026-03-16T00:00:00.000Z",
      doctorName: null,
      image: null,
      safetyStatus: "checked",
      demonstration: false,
      items: [
        {
          ...item,
          prescription_id: "prescription-delete",
        },
      ],
      warnings: [],
    });
    await new MedicationSchedule(repository).confirmSchedule({
      prescriptionId: "prescription-delete",
      items: [
        {
          ...item,
          prescription_id: "prescription-delete",
        },
      ],
      warnings: [],
      spokenWarningIds: [],
      acknowledgedWarningIds: [],
      safetyNoticeShown: false,
      safetyNoticeSpoken: false,
      safetyNoticeAcknowledged: false,
      confirmedAt: "2026-03-16T00:01:00.000Z",
    });
    const [alarm] = await createAlarmsFromConfirmedSchedule({
      prescriptionId: "prescription-delete",
      plans: [{ itemId: "item-1", times: ["09:00"], boxImage: null }],
      now: Date.parse("2026-03-16T03:00:00.000Z"),
      healthRepository: repository,
      alarmRepository,
    });
    if (!alarm) throw new Error("The confirmed schedule has no alarm.");
    await alarmRepository.reconcileDue(Date.parse("2026-03-16T04:00:00.000Z"));
    await alarmRepository.recordAction(
      alarm.alarm_id,
      "taken",
      Date.parse("2026-03-16T04:00:00.000Z"),
    );
    const database = await createDatabase(factory, databaseName);
    const seedTransaction = database.transaction(
      ["extraction_run", "medicine_box"],
      "readwrite",
    );
    seedTransaction.objectStore("extraction_run").put({
      run_id: "run-delete",
      prescription_id: "prescription-delete",
      run_no: 1,
      model_version: "test",
      raw_output: {},
      created_at: "2026-03-16T00:00:00.000Z",
    });
    seedTransaction.objectStore("medicine_box").put({
      box_id: "box-delete",
      prescription_id: "prescription-delete",
      item_id: item.item_id,
      box_image: new ArrayBuffer(0),
      expiry_date: "2027-01-01",
      scanned_at: "2026-03-16T00:00:00.000Z",
      match_status: "match",
    });
    await new Promise<void>((resolve, reject) => {
      seedTransaction.oncomplete = () => resolve();
      seedTransaction.onerror = () => reject(seedTransaction.error);
      seedTransaction.onabort = () => reject(seedTransaction.error);
    });
    database.close();

    await repository.deleteConfirmedPrescription("prescription-delete");

    expect(await repository.getPrescription("prescription-delete")).toBeNull();
    expect(await alarmRepository.listWithItems()).toEqual([]);
    expect(await repository.getAlarmLogs(alarm.alarm_id)).toEqual([]);
    const remainingDatabase = await createDatabase(factory, databaseName);
    const remaining = await new Promise<Record<string, unknown[][]>>(
      (resolve, reject) => {
        const transaction = remainingDatabase.transaction(
          [
            "prescription_item",
            "safety_warning",
            "extraction_run",
            "medicine_box",
            "alarm",
            "alarm_log",
          ],
          "readonly",
        );
        const records: Record<string, unknown[][]> = {};
        const names = [
          "prescription_item",
          "safety_warning",
          "extraction_run",
          "medicine_box",
          "alarm",
          "alarm_log",
        ] as const;
        let completed = 0;
        for (const name of names) {
          const request = transaction.objectStore(name).getAll();
          request.onsuccess = () => {
            records[name] = request.result;
            completed += 1;
            if (completed === names.length) resolve(records);
          };
          request.onerror = () => reject(request.error);
        }
        transaction.onerror = () => reject(transaction.error);
      },
    );
    remainingDatabase.close();
    expect(
      Object.values(remaining).every((records) => records.length === 0),
    ).toBe(true);
    await expect(
      repository.deleteConfirmedPrescription("prescription-delete"),
    ).rejects.toThrow(/confirmed prescription/);
  });
});
