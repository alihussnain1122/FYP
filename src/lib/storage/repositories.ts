import { createDatabase, DATABASE_NAME, type StoreName } from "./database";
import type {
  AlarmRecord,
  PrescriptionItemRecord,
  PrescriptionRecord,
} from "./health-records";
import {
  findNextDailyOccurrence,
  timestampForKarachiDateTime,
} from "@/lib/alarms/alarm-time";

export interface ConfirmedAlarmTimeChange {
  alarm_id: string;
  expected_alarm_time: string;
  alarm_time: string;
}

export interface UserProfile {
  user_id: "local-user";
  preferred_language: "ur" | "en";
  voice_speed: number;
  numeral_style: "western" | "eastern";
  wake_time: string | null;
  breakfast_time: string | null;
  lunch_time: string | null;
  dinner_time: string | null;
  sleep_time: string | null;
  alarm_repeat_interval_minutes: number;
  created_at: string;
}

export type UserProfileSettings = Partial<
  Pick<
    UserProfile,
    | "voice_speed"
    | "numeral_style"
    | "wake_time"
    | "breakfast_time"
    | "lunch_time"
    | "dinner_time"
    | "sleep_time"
    | "alarm_repeat_interval_minutes"
  >
>;

function isValidProfile(profile: UserProfile): boolean {
  return (
    Number.isFinite(profile.voice_speed) &&
    profile.voice_speed >= 0.5 &&
    profile.voice_speed <= 2 &&
    Number.isInteger(profile.alarm_repeat_interval_minutes) &&
    profile.alarm_repeat_interval_minutes >= 1 &&
    profile.alarm_repeat_interval_minutes <= 30 &&
    ["western", "eastern"].includes(profile.numeral_style) &&
    [
      profile.wake_time,
      profile.breakfast_time,
      profile.lunch_time,
      profile.dinner_time,
      profile.sleep_time,
    ].every((time) => time === null || /^([01]\d|2[0-3]):[0-5]\d$/.test(time))
  );
}

export class Repository<T extends object> {
  constructor(
    protected readonly factory: IDBFactory,
    private readonly storeName: StoreName,
    protected readonly databaseName = DATABASE_NAME,
  ) {}

  async get(key: IDBValidKey): Promise<T | undefined> {
    return this.withStore("readonly", (store) => store.get(key));
  }

  async getAll(): Promise<T[]> {
    return this.withStore("readonly", (store) => store.getAll());
  }

  async put(record: T): Promise<IDBValidKey> {
    return this.withStore("readwrite", (store) => store.put(record));
  }

  async delete(key: IDBValidKey): Promise<void> {
    await this.withStore("readwrite", (store) => store.delete(key));
  }

  private async withStore<R>(
    mode: IDBTransactionMode,
    operation: (store: IDBObjectStore) => IDBRequest<R>,
  ): Promise<R> {
    const database = await createDatabase(this.factory, this.databaseName);

    try {
      const transaction = database.transaction(this.storeName, mode);
      const completed = new Promise<void>((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onerror = (event) =>
          reject(
            (event.target && "error" in event.target && event.target.error) ||
              transaction.error ||
              new Error("Database transaction failed."),
          );
        transaction.onabort = (event) =>
          reject(
            (event.target && "error" in event.target && event.target.error) ||
              transaction.error ||
              new Error("Database transaction was aborted."),
          );
      });
      const request = operation(transaction.objectStore(this.storeName));
      const requestResult = new Promise<R>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () =>
          reject(request.error ?? new Error("Database request failed."));
      });
      const [result] = await Promise.all([requestResult, completed]);
      return result;
    } finally {
      database.close();
    }
  }
}

export class ProfileRepository extends Repository<UserProfile> {
  constructor(factory: IDBFactory, databaseName = DATABASE_NAME) {
    super(factory, "user_profile", databaseName);
  }

  async getOrCreate(): Promise<UserProfile> {
    const existing = await this.get("local-user");
    const defaults: UserProfile = {
      user_id: "local-user",
      preferred_language: "ur",
      voice_speed: 1,
      numeral_style: "western",
      wake_time: null,
      breakfast_time: null,
      lunch_time: null,
      dinner_time: null,
      sleep_time: null,
      alarm_repeat_interval_minutes: 5,
      created_at: new Date().toISOString(),
    };
    const profile = { ...defaults, ...existing };
    if (!existing || Object.keys(defaults).some((key) => !(key in existing))) {
      await this.put(profile);
    }
    return profile;
  }

  async setPreferredLanguage(
    language: UserProfile["preferred_language"],
  ): Promise<void> {
    await this.put({
      ...(await this.getOrCreate()),
      preferred_language: language,
    });
  }

  async saveSettings(settings: UserProfileSettings): Promise<UserProfile> {
    const current = await this.getOrCreate();
    const next = { ...current, ...settings };
    if (!isValidProfile(next)) {
      throw new Error("Profile settings are invalid.");
    }
    await this.put(next);
    return next;
  }

  async saveSettingsAndRecomputeConfirmedAlarms(
    settings: UserProfileSettings,
    changes: readonly ConfirmedAlarmTimeChange[],
    now: number,
  ): Promise<UserProfile> {
    const currentProfile = await this.getOrCreate();
    const nextProfile = { ...currentProfile, ...settings };
    if (!isValidProfile(nextProfile)) {
      throw new Error("Profile settings are invalid.");
    }
    if (changes.length === 0) {
      await this.put(nextProfile);
      return nextProfile;
    }
    if (
      !Number.isFinite(now) ||
      new Set(changes.map(({ alarm_id }) => alarm_id)).size !==
        changes.length ||
      changes.some(
        ({ alarm_time, expected_alarm_time }) =>
          timestampForKarachiDateTime("2026-01-01", alarm_time) === null ||
          timestampForKarachiDateTime("2026-01-01", expected_alarm_time) ===
            null,
      )
    ) {
      throw new Error("Alarm recalculation input is invalid.");
    }

    const database = await createDatabase(this.factory, this.databaseName);
    try {
      const transaction = database.transaction(
        ["user_profile", "alarm", "prescription", "prescription_item"],
        "readwrite",
      );
      const completed = new Promise<void>((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onerror = () =>
          reject(transaction.error ?? new Error("Alarm update failed."));
        transaction.onabort = () =>
          reject(transaction.error ?? new Error("Alarm update was aborted."));
      });
      const profileStore = transaction.objectStore("user_profile");
      const alarmStore = transaction.objectStore("alarm");
      const profileRequest = profileStore.get("local-user") as IDBRequest<
        UserProfile | undefined
      >;
      const alarmsRequest = alarmStore.getAll() as IDBRequest<AlarmRecord[]>;
      const prescriptionsRequest = transaction
        .objectStore("prescription")
        .getAll() as IDBRequest<PrescriptionRecord[]>;
      const itemsRequest = transaction
        .objectStore("prescription_item")
        .getAll() as IDBRequest<PrescriptionItemRecord[]>;
      let loaded = 0;
      let invalidSchedule = false;
      let profile: UserProfile | undefined;
      let alarms: AlarmRecord[] = [];
      let prescriptions: PrescriptionRecord[] = [];
      let items: PrescriptionItemRecord[] = [];
      const applyWhenReady = () => {
        loaded += 1;
        if (loaded !== 4) return;
        profile = profileRequest.result;
        alarms = alarmsRequest.result;
        prescriptions = prescriptionsRequest.result;
        items = itemsRequest.result;
        if (!profile) {
          invalidSchedule = true;
          transaction.abort();
          return;
        }
        const updatedProfile = { ...profile, ...settings };
        if (!isValidProfile(updatedProfile)) {
          invalidSchedule = true;
          transaction.abort();
          return;
        }
        for (const change of changes) {
          const alarm = alarms.find(
            (record) => record.alarm_id === change.alarm_id,
          );
          const prescription = alarm
            ? prescriptions.find(
                (record) => record.prescription_id === alarm.prescription_id,
              )
            : undefined;
          const item = alarm
            ? items.find((record) => record.item_id === alarm.item_id)
            : undefined;
          if (
            !alarm ||
            !alarm.is_active ||
            alarm.alarm_time !== change.expected_alarm_time ||
            !prescription ||
            prescription.status !== "confirmed" ||
            !item ||
            !item.user_verified ||
            item.prescription_id !== prescription.prescription_id
          ) {
            invalidSchedule = true;
            transaction.abort();
            return;
          }
          const next = findNextDailyOccurrence(
            change.alarm_time,
            alarm.start_date,
            alarm.end_date,
            now,
          );
          alarmStore.put({
            ...alarm,
            alarm_time: change.alarm_time,
            is_active: next !== null,
            next_fire_at: next === null ? null : new Date(next).toISOString(),
            next_fire_reason: "dose",
            repeat_count: 0,
            last_triggered_at: null,
          } satisfies AlarmRecord);
        }
        profileStore.put(updatedProfile);
        profile = updatedProfile;
      };

      for (const request of [
        profileRequest,
        alarmsRequest,
        prescriptionsRequest,
        itemsRequest,
      ]) {
        request.onsuccess = applyWhenReady;
        request.onerror = () => transaction.abort();
      }

      try {
        await completed;
      } catch (error) {
        if (invalidSchedule) {
          throw new Error(
            "Only active alarms from confirmed prescriptions can be recalculated.",
          );
        }
        throw error;
      }
      if (!profile) throw new Error("Profile settings could not be saved.");
      return profile;
    } finally {
      database.close();
    }
  }

  async getAlarmRepeatTimeoutMs(): Promise<number> {
    const profile = await this.getOrCreate();
    return profile.alarm_repeat_interval_minutes * 60_000;
  }

  async deleteAllData(): Promise<void> {
    const database = await createDatabase(this.factory, this.databaseName);
    try {
      const storeNames = Array.from(database.objectStoreNames);
      const transaction = database.transaction(storeNames, "readwrite");
      const completed = new Promise<void>((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onerror = () =>
          reject(
            transaction.error ?? new Error("Local data could not be deleted."),
          );
        transaction.onabort = () =>
          reject(
            transaction.error ?? new Error("Local data deletion was aborted."),
          );
      });
      for (const storeName of storeNames) {
        transaction.objectStore(storeName).clear();
      }
      await completed;
    } finally {
      database.close();
    }
  }
}
