// @vitest-environment node

import fc from "fast-check";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  advanceDueAlarm,
  recordAlarmAction,
  RESPONSE_TIMEOUT_MS,
} from "@/lib/alarms/alarm-state";
import {
  getDoseTime,
  parseFrequency,
  type DailyTimePreferences,
} from "@/lib/alarms/frequency";
import {
  addCalendarDays,
  timestampForKarachiDateTime,
} from "@/lib/alarms/alarm-time";
import { MedicationAlarm } from "@/lib/alarms/medication-alarm";
import { createDatabase } from "@/lib/storage/database";
import { ProfileRepository } from "@/lib/storage/repositories";
import type {
  AlarmRecord,
  PrescriptionItemRecord,
  PrescriptionRecord,
} from "@/lib/storage/health-records";
import { validateScheduleItems } from "@/lib/review/medication-schedule";

const preferences: DailyTimePreferences = {
  wake_time: "07:00",
  breakfast_time: "08:00",
  lunch_time: "13:00",
  dinner_time: "19:00",
  sleep_time: "22:00",
};

function makePrescription(
  status: PrescriptionRecord["status"] = "confirmed",
): PrescriptionRecord {
  return {
    prescription_id: "prescription-1",
    user_id: "local-user",
    captured_at: "2026-03-16T00:00:00.000Z",
    confirmed_at: status === "confirmed" ? "2026-03-16T00:00:00.000Z" : null,
    doctor_name: null,
    image_blob: null,
    status,
    has_low_conf_fields: false,
    safety_status: "checked",
    safety_notice_acknowledged: true,
    safety_notice_spoken: true,
    demonstration: false,
  };
}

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
    ...overrides,
  };
}

function makeAlarm(overrides: Partial<AlarmRecord> = {}): AlarmRecord {
  return {
    alarm_id: "alarm-1",
    prescription_id: "prescription-1",
    item_id: "item-1",
    box_id: null,
    alarm_time: "09:00",
    repeat_days: "daily",
    voice_text_ur: "TestDrugA، 1",
    is_confirmed: true,
    is_active: true,
    start_date: "2026-03-16",
    end_date: "2026-03-20",
    timezone: "Asia/Karachi",
    next_fire_at: "2026-03-16T04:00:00.000Z",
    next_fire_reason: "dose",
    repeat_count: 0,
    last_triggered_at: null,
    box_image_blob: null,
    ...overrides,
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("frequency parsing and Karachi schedule times", () => {
  it.each([
    ["OD", ["morning"]],
    ["BD", ["morning", "night"]],
    ["TDS", ["morning", "noon", "night"]],
    ["QID", ["morning", "noon", "evening", "night"]],
    ["HS", ["night"]],
    ["۱-۰-۱", ["morning", "night"]],
    ["صبح دوپہر رات", ["morning", "noon", "night"]],
    ["روزانہ دو بار", ["morning", "night"]],
  ])("parses %s to explicitly scheduled slots", (value, expected) => {
    expect(parseFrequency(value)).toEqual(expected);
  });

  it("keeps unknown frequencies unresolved and applies the configured meal offset", () => {
    expect(parseFrequency("as directed")).toBeNull();
    expect(getDoseTime("morning", "before", preferences)).toBe("07:30");
    expect(getDoseTime("morning", "after", preferences)).toBe("08:30");
    expect(getDoseTime("noon", "with", preferences)).toBe("13:00");
    expect(getDoseTime("night", null, preferences)).toBe("22:00");
  });

  it("uses fixed Asia/Karachi calendar days without daylight-saving shifts", () => {
    const first = timestampForKarachiDateTime("2026-03-16", "09:00");
    const next = timestampForKarachiDateTime("2026-03-17", "09:00");
    expect(first).not.toBeNull();
    expect(next! - first!).toBe(24 * 60 * 60_000);
    expect(addCalendarDays("2026-03-16", 4)).toBe("2026-03-20");
  });
});

describe("review confirmation validation and INV-01 alarms", () => {
  it("requires low-confidence fields to be resolved, including nullable ones", () => {
    const unresolved = makeItem({
      field_confidence: {
        brand_name: "low",
        salt: "low",
        strength: "high",
        quantity: "high",
        frequency: "high",
        food_timing: "high",
        duration_days: "high",
      },
    });
    expect(validateScheduleItems([unresolved])).toContainEqual({
      itemId: "item-1",
      field: "brand_name",
      code: "unresolved",
    });
    expect(validateScheduleItems([unresolved])).toContainEqual({
      itemId: "item-1",
      field: "salt",
      code: "unresolved",
    });
    expect(
      validateScheduleItems([
        { ...unresolved, verified_fields: ["brand_name", "salt"] },
      ]),
    ).toEqual([]);
  });

  it("rejects draft schedules and missing explicit alarm confirmation", () => {
    expect(() =>
      MedicationAlarm.createAlarm(
        makePrescription("draft"),
        makeItem(),
        {
          alarmId: "alarm-1",
          alarmTime: "09:00",
          startDate: "2026-03-16",
          endDate: "2026-03-20",
          boxImage: null,
          now: Date.parse("2026-03-16T03:00:00.000Z"),
        },
        true,
      ),
    ).toThrow(/confirmed/);

    expect(() =>
      MedicationAlarm.createAlarm(
        makePrescription(),
        makeItem(),
        {
          alarmId: "alarm-1",
          alarmTime: "09:00",
          startDate: "2026-03-16",
          endDate: "2026-03-20",
          boxImage: null,
          now: Date.parse("2026-03-16T03:00:00.000Z"),
        },
        false,
      ),
    ).toThrow(/explicit user action/);
  });

  it("generates action sequences with zero alarm creations before confirmation", () => {
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom("confirm", "attempt", "edit", "reject"), {
          maxLength: 100,
        }),
        (actions) => {
          let confirmed = false;
          let rejected = false;
          for (const action of actions) {
            if (action === "confirm" && !rejected) confirmed = true;
            if (action === "reject") rejected = true;
            if (action !== "attempt" || rejected) continue;
            const result = () =>
              MedicationAlarm.createAlarm(
                makePrescription(confirmed ? "confirmed" : "draft"),
                makeItem(),
                {
                  alarmId: "property-alarm",
                  alarmTime: "09:00",
                  startDate: "2026-03-16",
                  endDate: "2026-03-20",
                  boxImage: null,
                  now: Date.parse("2026-03-16T03:00:00.000Z"),
                },
                confirmed,
              );
            if (confirmed) {
              expect(result().is_confirmed).toBe(true);
            } else {
              expect(result).toThrow();
            }
          }
        },
      ),
      { numRuns: 500 },
    );
  });

  it("generates anchor-change sequences with zero updates to unconfirmed schedules", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.constantFrom("confirm", "attempt", "edit", "reject", "anchor"),
          { minLength: 1, maxLength: 20 },
        ),
        async (actions) => {
          const factory = new IDBFactory();
          const databaseName = "rehbar-anchor-property-test";
          const profiles = new ProfileRepository(factory, databaseName);
          await profiles.saveSettings({ wake_time: "07:00" });
          const database = await createDatabase(factory, databaseName);
          const seed = database.transaction(
            ["prescription", "prescription_item", "alarm"],
            "readwrite",
          );
          seed.objectStore("prescription").put(makePrescription("draft"));
          seed
            .objectStore("prescription_item")
            .put(makeItem({ user_verified: false }));
          seed.objectStore("alarm").put(
            makeAlarm({
              alarm_time: "07:00",
              dose_slot: "morning",
              next_fire_at: "2026-03-16T02:00:00.000Z",
            }),
          );
          await new Promise<void>((resolve, reject) => {
            seed.oncomplete = () => resolve();
            seed.onerror = () => reject(seed.error);
            seed.onabort = () => reject(seed.error);
          });
          database.close();

          let confirmed = false;
          let rejected = false;
          let currentAlarmTime = "07:00";
          let nextAlarmTime = "08:00";
          const now = Date.parse("2026-03-16T01:00:00.000Z");
          try {
            for (const action of actions) {
              if (action === "confirm" && !rejected) {
                const confirmationDb = await createDatabase(
                  factory,
                  databaseName,
                );
                const transaction = confirmationDb.transaction(
                  ["prescription", "prescription_item"],
                  "readwrite",
                );
                transaction
                  .objectStore("prescription")
                  .put(makePrescription("confirmed"));
                transaction
                  .objectStore("prescription_item")
                  .put(makeItem({ user_verified: true }));
                await new Promise<void>((resolve, reject) => {
                  transaction.oncomplete = () => resolve();
                  transaction.onerror = () => reject(transaction.error);
                  transaction.onabort = () => reject(transaction.error);
                });
                confirmationDb.close();
                confirmed = true;
              }
              if (action === "reject" && !confirmed) rejected = true;
              if (action !== "attempt" && action !== "anchor") continue;

              const nextTime = nextAlarmTime;
              if (confirmed && !rejected) {
                await profiles.saveSettingsAndRecomputeConfirmedAlarms(
                  { wake_time: nextTime },
                  [
                    {
                      alarm_id: "alarm-1",
                      expected_alarm_time: currentAlarmTime,
                      alarm_time: nextTime,
                    },
                  ],
                  now,
                );
                currentAlarmTime = nextTime;
                nextAlarmTime = nextTime === "07:00" ? "08:00" : "07:00";
              } else {
                await expect(
                  profiles.saveSettingsAndRecomputeConfirmedAlarms(
                    { wake_time: nextTime },
                    [
                      {
                        alarm_id: "alarm-1",
                        expected_alarm_time: currentAlarmTime,
                        alarm_time: nextTime,
                      },
                    ],
                    now,
                  ),
                ).rejects.toThrow(/confirmed prescriptions/);
                const savedProfile = await profiles.getOrCreate();
                expect(savedProfile.wake_time).toBe("07:00");
                const checkDb = await createDatabase(factory, databaseName);
                const alarmRequest = checkDb
                  .transaction("alarm", "readonly")
                  .objectStore("alarm")
                  .get("alarm-1");
                const savedAlarm = await new Promise<AlarmRecord>(
                  (resolve, reject) => {
                    alarmRequest.onsuccess = () => resolve(alarmRequest.result);
                    alarmRequest.onerror = () => reject(alarmRequest.error);
                  },
                );
                checkDb.close();
                expect(savedAlarm.alarm_time).toBe("07:00");
              }
            }
          } finally {
            const deletion = factory.deleteDatabase(databaseName);
            await new Promise<void>((resolve, reject) => {
              deletion.onsuccess = () => resolve();
              deletion.onerror = () => reject(deletion.error);
            });
          }
        },
      ),
      { numRuns: 25 },
    );
  }, 20_000);
});

describe("alarm timing state machine", () => {
  it("uses a five-minute default response repeat interval", () => {
    expect(RESPONSE_TIMEOUT_MS).toBe(5 * 60_000);
  });

  it("fires at the absolute time, snoozes for ten minutes, repeats three times, then logs missed", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-16T03:59:00.000Z"));
    let alarm = makeAlarm();

    vi.advanceTimersByTime(60_000);
    let transition = advanceDueAlarm(alarm, Date.now());
    expect(transition.ringTimes).toHaveLength(1);
    alarm = transition.alarm;

    transition = recordAlarmAction(alarm, "snoozed", Date.now());
    expect(Date.parse(transition.alarm.next_fire_at!)).toBe(
      Date.now() + 10 * 60_000,
    );
    expect(transition.logs[0]?.user_action).toBe("snoozed");
    alarm = transition.alarm;

    vi.advanceTimersByTime(10 * 60_000);
    transition = advanceDueAlarm(alarm, Date.now());
    expect(transition.ringTimes).toHaveLength(1);
    alarm = transition.alarm;

    vi.advanceTimersByTime(20 * 60_000);
    transition = advanceDueAlarm(alarm, Date.now());
    expect(transition.ringTimes).toHaveLength(3);
    expect(transition.logs.map((log) => log.user_action)).toEqual(["missed"]);
    expect(transition.alarm.repeat_count).toBe(0);
  });

  it("reconciles overdue repeats after the app was closed", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-16T04:00:00.000Z"));
    const initial = advanceDueAlarm(makeAlarm(), Date.now());
    vi.advanceTimersByTime(20 * 60_000);
    const resumed = advanceDueAlarm(initial.alarm, Date.now());
    expect(resumed.ringTimes).toHaveLength(3);
    expect(resumed.logs[0]?.user_action).toBe("missed");
    expect(resumed.alarm.is_active).toBe(true);
  });

  it("records Taken and schedules only the next occurrence", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-16T04:00:00.000Z"));
    const due = advanceDueAlarm(makeAlarm(), Date.now());
    const transition = recordAlarmAction(due.alarm, "taken", Date.now());
    expect(transition.logs[0]?.user_action).toBe("taken");
    expect(transition.alarm.next_fire_at).toBe("2026-03-17T04:00:00.000Z");
  });
});
