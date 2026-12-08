// @vitest-environment node

import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";
import { createDatabase } from "@/lib/storage/database";
import {
  ProfileRepository,
  type UserProfileSettings,
} from "@/lib/storage/repositories";
import { ChatRepository } from "@/lib/storage/chat-repository";
import { VerificationRepository } from "@/lib/storage/verification-repository";
import {
  deleteTemporaryCapture,
  getTemporaryCapture,
  saveTemporaryCapture,
} from "@/lib/storage/capture-repository";

const databaseName = "rehbar-foundations-test";
let factory: IDBFactory;

async function seedAlarmSchedule(status: "confirmed" | "draft"): Promise<void> {
  const database = await createDatabase(factory, databaseName);
  const transaction = database.transaction(
    ["prescription", "prescription_item", "alarm"],
    "readwrite",
  );
  transaction.objectStore("prescription").put({
    prescription_id: "prescription-anchor",
    user_id: "local-user",
    captured_at: "2026-03-15T00:00:00.000Z",
    confirmed_at: status === "confirmed" ? "2026-03-15T01:00:00.000Z" : null,
    doctor_name: null,
    image_blob: null,
    status,
    has_low_conf_fields: false,
    safety_status: "checked",
    safety_notice_acknowledged: true,
    safety_notice_spoken: true,
    demonstration: false,
  });
  transaction.objectStore("prescription_item").put({
    item_id: "item-anchor",
    prescription_id: "prescription-anchor",
    medicine_id: null,
    medicine_name: "TestDrugA",
    salt: null,
    strength: null,
    quantity: "1",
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
    user_verified: status === "confirmed",
    box_image_blob: null,
  });
  transaction.objectStore("alarm").put({
    alarm_id: "alarm-anchor",
    prescription_id: "prescription-anchor",
    item_id: "item-anchor",
    box_id: null,
    alarm_time: "08:00",
    dose_slot: "morning",
    repeat_days: "daily",
    voice_text_ur: "Test reminder",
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
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
  database.close();
}

async function readProfileAndAlarm(): Promise<{
  settings: UserProfileSettings;
  alarm: { alarm_time: string; next_fire_at: string | null };
}> {
  const database = await createDatabase(factory, databaseName);
  const transaction = database.transaction(
    ["user_profile", "alarm"],
    "readonly",
  );
  const [settings, alarm] = await Promise.all(
    [
      transaction.objectStore("user_profile").get("local-user"),
      transaction.objectStore("alarm").get("alarm-anchor"),
    ].map(
      (request) =>
        new Promise((resolve, reject) => {
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        }),
    ),
  );
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
  database.close();
  const savedAlarm = alarm as {
    alarm_time: string;
    next_fire_at: string | null;
  };
  return {
    settings: settings as UserProfileSettings,
    alarm: {
      alarm_time: savedAlarm.alarm_time,
      next_fire_at: savedAlarm.next_fire_at,
    },
  };
}

afterEach(async () => {
  const request = factory.deleteDatabase(databaseName);
  await new Promise<void>((resolve, reject) => {
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
});

describe("IndexedDB schema and repositories", () => {
  it("creates the application stores and required indexes", async () => {
    factory = new IDBFactory();
    const database = await createDatabase(factory, databaseName);

    expect(Array.from(database.objectStoreNames)).toEqual(
      expect.arrayContaining([
        "user_profile",
        "prescription",
        "extraction_run",
        "prescription_item",
        "safety_warning",
        "medicine_reference",
        "interaction_rule",
        "medicine_box",
        "alarm",
        "alarm_log",
        "chat_message",
      ]),
    );
    expect(
      Array.from(
        database.transaction("prescription").objectStore("prescription")
          .indexNames,
      ),
    ).toEqual(expect.arrayContaining(["status", "captured_at"]));
    database.close();
  });

  it("preserves profile data through a schema upgrade and saves locale locally", async () => {
    factory = new IDBFactory();
    const legacy = factory.open(databaseName, 1);
    await new Promise<void>((resolve, reject) => {
      legacy.onupgradeneeded = () => {
        const store = legacy.result.createObjectStore("user_profile", {
          keyPath: "user_id",
        });
        store.put({
          user_id: "local-user",
          preferred_language: "ur",
          voice_speed: 1,
          created_at: "2026-01-01T00:00:00.000Z",
        });
      };
      legacy.onsuccess = () => {
        legacy.result.close();
        resolve();
      };
      legacy.onerror = () => reject(legacy.error);
    });

    const database = await createDatabase(factory, databaseName);
    const profiles = new ProfileRepository(factory, databaseName);

    expect((await profiles.getOrCreate()).preferred_language).toBe("ur");
    await profiles.setPreferredLanguage("en");
    expect((await profiles.getOrCreate()).preferred_language).toBe("en");
    expect(database.version).toBeGreaterThan(1);
    database.close();
  });

  it("persists profile alarm timing preferences", async () => {
    factory = new IDBFactory();
    const profiles = new ProfileRepository(factory, databaseName);

    await profiles.saveSettings({ alarm_repeat_interval_minutes: 12 });

    expect(await profiles.getAlarmRepeatTimeoutMs()).toBe(12 * 60_000);
    expect((await profiles.getOrCreate()).alarm_repeat_interval_minutes).toBe(
      12,
    );
  });

  it("recalculates only approved active alarms from confirmed schedules", async () => {
    factory = new IDBFactory();
    const profiles = new ProfileRepository(factory, databaseName);
    await profiles.saveSettings({ wake_time: "08:00" });
    await seedAlarmSchedule("confirmed");

    await profiles.saveSettingsAndRecomputeConfirmedAlarms(
      { wake_time: "09:00" },
      [
        {
          alarm_id: "alarm-anchor",
          expected_alarm_time: "08:00",
          alarm_time: "09:00",
        },
      ],
      Date.parse("2026-03-16T03:00:00.000Z"),
    );

    const saved = await readProfileAndAlarm();
    expect(saved.settings).toMatchObject({ wake_time: "09:00" });
    expect(saved.alarm).toEqual({
      alarm_time: "09:00",
      next_fire_at: "2026-03-16T04:00:00.000Z",
    });
  });

  it("rejects anchor recalculation for an unconfirmed prescription atomically", async () => {
    factory = new IDBFactory();
    const profiles = new ProfileRepository(factory, databaseName);
    await profiles.saveSettings({ wake_time: "08:00" });
    await seedAlarmSchedule("draft");

    await expect(
      profiles.saveSettingsAndRecomputeConfirmedAlarms(
        { wake_time: "09:00" },
        [
          {
            alarm_id: "alarm-anchor",
            expected_alarm_time: "08:00",
            alarm_time: "09:00",
          },
        ],
        Date.parse("2026-03-16T03:00:00.000Z"),
      ),
    ).rejects.toThrow(/active alarms from confirmed prescriptions/);

    const saved = await readProfileAndAlarm();
    expect(saved.settings).toMatchObject({ wake_time: "08:00" });
    expect(saved.alarm).toEqual({
      alarm_time: "08:00",
      next_fire_at: "2026-03-16T03:00:00.000Z",
    });
  });

  it("keeps chat local and supports explicit deletion", async () => {
    factory = new IDBFactory();
    const repository = new ChatRepository(factory, databaseName);
    await repository.appendExchange(
      {
        message_id: "chat-user",
        role: "user",
        text: "PRIVATE_CHAT_TEXT",
        used_item_ids: [],
        created_at: "2026-03-16T00:00:00.000Z",
      },
      {
        message_id: "chat-assistant",
        role: "assistant",
        text: "Local response",
        used_item_ids: ["item-1"],
        created_at: "2026-03-16T00:00:00.001Z",
      },
    );

    expect(await repository.list()).toHaveLength(2);
    await repository.clear();
    expect(await repository.list()).toEqual([]);
  });

  it("stores verification history in IndexedDB", async () => {
    factory = new IDBFactory();
    const repository = new VerificationRepository(factory, databaseName);
    await repository.save({
      box_id: "box-1",
      prescription_id: "prescription-1",
      item_id: "item-1",
      brand_name: "TestDrugA",
      strength: "TEST_ONLY_STRENGTH",
      expiry_date: "2027-01-01",
      match_status: "match",
      expiry_status: "valid",
      image_blob: new ArrayBuffer(0),
      checked_at: "2026-03-16T00:00:00.000Z",
    });

    await expect(repository.list("prescription-1")).resolves.toMatchObject([
      { box_id: "box-1", item_id: "item-1", match_status: "match" },
    ]);
  });

  it("deletes all locally stored profile and health data", async () => {
    factory = new IDBFactory();
    const profiles = new ProfileRepository(factory, databaseName);
    const database = await createDatabase(factory, databaseName);
    const transaction = database.transaction(
      ["chat_message", "prescription"],
      "readwrite",
    );
    transaction.objectStore("chat_message").put({
      message_id: "delete-chat",
      role: "user",
      text: "PRIVATE_CHAT_TEXT",
      used_item_ids: [],
      created_at: "2026-03-16T00:00:00.000Z",
    });
    transaction.objectStore("prescription").put({
      prescription_id: "delete-prescription",
    });
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
    database.close();

    await profiles.deleteAllData();

    const reopened = await createDatabase(factory, databaseName);
    const counts = await Promise.all(
      ["chat_message", "prescription", "user_profile"].map(
        (storeName) =>
          new Promise<number>((resolve, reject) => {
            const request = reopened
              .transaction(storeName, "readonly")
              .objectStore(storeName)
              .count();
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
          }),
      ),
    );
    reopened.close();
    expect(counts).toEqual([0, 0, 0]);
  });

  it("stores and deletes temporary prescription captures only on-device", async () => {
    factory = new IDBFactory();
    const image = new Blob([Uint8Array.from([1, 2, 3])], {
      type: "image/jpeg",
    });
    const saved = await saveTemporaryCapture(image, factory, databaseName);

    expect(saved.id).toMatch(/^temporary-capture:/);
    const restored = await getTemporaryCapture(saved.id, factory, databaseName);
    expect(restored?.id).toBe(saved.id);
    expect(restored?.image.type).toBe(image.type);
    expect(await restored?.image.arrayBuffer()).toEqual(
      await image.arrayBuffer(),
    );
    await deleteTemporaryCapture(saved.id, factory, databaseName);
    expect(
      await getTemporaryCapture(saved.id, factory, databaseName),
    ).toBeNull();
  });
});
