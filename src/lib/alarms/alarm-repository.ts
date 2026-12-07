import type {
  AlarmLogRecord,
  AlarmRecord,
  PrescriptionItemRecord,
  PrescriptionRecord,
} from "@/lib/storage/health-records";
import { createDatabase, DATABASE_NAME } from "@/lib/storage/database";
import { ProfileRepository } from "@/lib/storage/repositories";
import { advanceDueAlarm, recordAlarmAction } from "./alarm-state";
import {
  findNextDailyOccurrence,
  timestampForKarachiDateTime,
} from "./alarm-time";

export interface AlarmWithItem {
  alarm: AlarmRecord;
  item: PrescriptionItemRecord;
}

function defaultFactory(factory?: IDBFactory): IDBFactory {
  const resolved =
    factory ?? (typeof window === "undefined" ? undefined : window.indexedDB);
  if (!resolved) throw new Error("Local alarm storage is unavailable.");
  return resolved;
}

function complete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Alarm transaction failed."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Alarm transaction aborted."));
  });
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Alarm database request failed."));
  });
}

export class AlarmRepository {
  constructor(
    private readonly factory?: IDBFactory,
    private readonly databaseName = DATABASE_NAME,
  ) {}

  private databaseFactory(): IDBFactory {
    return defaultFactory(this.factory);
  }

  async listWithItems(): Promise<AlarmWithItem[]> {
    const database = await createDatabase(
      this.databaseFactory(),
      this.databaseName,
    );
    try {
      const transaction = database.transaction(
        ["alarm", "prescription_item"],
        "readonly",
      );
      const completed = complete(transaction);
      const alarmRequest = result(
        transaction.objectStore("alarm").getAll(),
      ) as Promise<AlarmRecord[]>;
      const itemRequest = result(
        transaction.objectStore("prescription_item").getAll(),
      ) as Promise<PrescriptionItemRecord[]>;
      const [alarms, items] = await Promise.all([
        alarmRequest,
        itemRequest,
        completed,
      ]).then(([allAlarms, allItems]) => [allAlarms, allItems] as const);
      return alarms.flatMap((alarm) => {
        const item = items.find((record) => record.item_id === alarm.item_id);
        return item ? [{ alarm, item }] : [];
      });
    } finally {
      database.close();
    }
  }

  async getWithItem(alarmId: string): Promise<AlarmWithItem | null> {
    const database = await createDatabase(
      this.databaseFactory(),
      this.databaseName,
    );
    try {
      const transaction = database.transaction(
        ["alarm", "prescription_item"],
        "readonly",
      );
      const completed = complete(transaction);
      const alarmRequest = result(
        transaction.objectStore("alarm").get(alarmId),
      ) as Promise<AlarmRecord | undefined>;
      const itemRequest = result(
        transaction.objectStore("prescription_item").getAll(),
      ) as Promise<PrescriptionItemRecord[]>;
      const [alarm, items] = await Promise.all([
        alarmRequest,
        itemRequest,
        completed,
      ]).then(([record, allItems]) => [record, allItems] as const);
      if (!alarm) return null;
      const item = items.find((record) => record.item_id === alarm.item_id);
      return item ? { alarm, item } : null;
    } finally {
      database.close();
    }
  }

  async attachVerifiedBox(alarmId: string, boxId: string): Promise<void> {
    const database = await createDatabase(
      this.databaseFactory(),
      this.databaseName,
    );
    try {
      const transaction = database.transaction(
        ["alarm", "medicine_box"],
        "readwrite",
      );
      const completed = complete(transaction);
      let invalidLink = false;
      const alarmStore = transaction.objectStore("alarm");
      const boxStore = transaction.objectStore("medicine_box");
      const alarmRequest = alarmStore.get(alarmId) as IDBRequest<
        AlarmRecord | undefined
      >;
      const boxRequest = boxStore.get(boxId) as IDBRequest<
        | {
            box_id: string;
            prescription_id: string;
            item_id: string | null;
            image_blob: ArrayBuffer;
          }
        | undefined
      >;
      let loaded = 0;
      const linkWhenReady = () => {
        loaded += 1;
        if (loaded !== 2) return;
        const alarm = alarmRequest.result;
        const box = boxRequest.result;
        if (
          !alarm ||
          !box ||
          box.item_id !== alarm.item_id ||
          box.prescription_id !== alarm.prescription_id
        ) {
          invalidLink = true;
          transaction.abort();
          return;
        }
        alarmStore.put({
          ...alarm,
          box_id: box.box_id,
          box_image_blob: box.image_blob,
        } satisfies AlarmRecord);
      };
      alarmRequest.onsuccess = linkWhenReady;
      boxRequest.onsuccess = linkWhenReady;
      alarmRequest.onerror = () => transaction.abort();
      boxRequest.onerror = () => transaction.abort();
      try {
        await completed;
      } catch (error) {
        if (invalidLink)
          throw new Error(
            "The medicine-box history does not match this alarm.",
          );
        throw error;
      }
    } finally {
      database.close();
    }
  }

  async createFromConfirmedPrescription(
    prescriptionId: string,
    alarms: AlarmRecord[],
  ): Promise<void> {
    if (
      alarms.some(
        (alarm) =>
          alarm.prescription_id !== prescriptionId || !alarm.is_confirmed,
      )
    ) {
      throw new Error("Alarm records do not match the confirmed schedule.");
    }

    const database = await createDatabase(
      this.databaseFactory(),
      this.databaseName,
    );
    try {
      const transaction = database.transaction(
        ["prescription", "prescription_item", "alarm"],
        "readwrite",
      );
      const completed = complete(transaction);
      let invalidSchedule = false;
      const prescriptionRequest = transaction
        .objectStore("prescription")
        .get(prescriptionId);
      prescriptionRequest.onsuccess = () => {
        const prescription = prescriptionRequest.result as
          PrescriptionRecord | undefined;
        if (!prescription || prescription.status !== "confirmed") {
          invalidSchedule = true;
          transaction.abort();
          return;
        }
        const itemRequest = transaction
          .objectStore("prescription_item")
          .getAll();
        itemRequest.onsuccess = () => {
          const itemIds = new Set(
            (itemRequest.result as PrescriptionItemRecord[])
              .filter(
                (item) =>
                  item.prescription_id === prescriptionId && item.user_verified,
              )
              .map((item) => item.item_id),
          );
          if (alarms.some((alarm) => !itemIds.has(alarm.item_id))) {
            invalidSchedule = true;
            transaction.abort();
            return;
          }
          const alarmStore = transaction.objectStore("alarm");
          for (const alarm of alarms) alarmStore.add(alarm);
        };
      };
      try {
        await completed;
      } catch (error) {
        if (invalidSchedule) {
          throw new Error("Alarms can only be saved for a confirmed schedule.");
        }
        throw error;
      }
    } finally {
      database.close();
    }
  }

  async setActive(
    alarmId: string,
    active: boolean,
    now: number,
  ): Promise<void> {
    const database = await createDatabase(
      this.databaseFactory(),
      this.databaseName,
    );
    try {
      const transaction = database.transaction("alarm", "readwrite");
      const completed = complete(transaction);
      const store = transaction.objectStore("alarm");
      const request = store.get(alarmId);
      request.onsuccess = () => {
        const alarm = request.result as AlarmRecord | undefined;
        if (!alarm) {
          transaction.abort();
          return;
        }
        const next = active
          ? findNextDailyOccurrence(
              alarm.alarm_time,
              alarm.start_date,
              alarm.end_date,
              now,
            )
          : null;
        store.put({
          ...alarm,
          is_active: active && next !== null,
          next_fire_at: next === null ? null : new Date(next).toISOString(),
          next_fire_reason: "dose",
          repeat_count: 0,
          last_triggered_at: null,
        } satisfies AlarmRecord);
      };
      await completed;
    } finally {
      database.close();
    }
  }

  async editTime(
    alarmId: string,
    alarmTime: string,
    now: number,
  ): Promise<void> {
    if (timestampForKarachiDateTime("2026-01-01", alarmTime) === null) {
      throw new Error("Alarm time is invalid.");
    }
    const database = await createDatabase(
      this.databaseFactory(),
      this.databaseName,
    );
    try {
      const transaction = database.transaction("alarm", "readwrite");
      const completed = complete(transaction);
      const store = transaction.objectStore("alarm");
      const request = store.get(alarmId);
      request.onsuccess = () => {
        const alarm = request.result as AlarmRecord | undefined;
        if (!alarm) {
          transaction.abort();
          return;
        }
        const next = alarm.is_active
          ? findNextDailyOccurrence(
              alarmTime,
              alarm.start_date,
              alarm.end_date,
              now,
            )
          : null;
        store.put({
          ...alarm,
          alarm_time: alarmTime,
          is_active: alarm.is_active && next !== null,
          next_fire_at: next === null ? null : new Date(next).toISOString(),
          next_fire_reason: "dose",
          repeat_count: 0,
          last_triggered_at: null,
        } satisfies AlarmRecord);
      };
      await completed;
    } finally {
      database.close();
    }
  }

  async recordAction(
    alarmId: string,
    action: "taken" | "snoozed",
    now: number,
  ): Promise<void> {
    const database = await createDatabase(
      this.databaseFactory(),
      this.databaseName,
    );
    try {
      const transaction = database.transaction(
        ["alarm", "alarm_log"],
        "readwrite",
      );
      const completed = complete(transaction);
      const alarms = transaction.objectStore("alarm");
      const request = alarms.get(alarmId);
      let invalidRingState = false;
      request.onsuccess = () => {
        const alarm = request.result as AlarmRecord | undefined;
        if (
          !alarm ||
          !alarm.is_active ||
          !alarm.last_triggered_at ||
          alarm.next_fire_reason !== "response_timeout"
        ) {
          invalidRingState = true;
          transaction.abort();
          return;
        }
        const transition = recordAlarmAction(alarm, action, now);
        alarms.put(transition.alarm);
        for (const log of transition.logs) {
          transaction.objectStore("alarm_log").add(log);
        }
      };
      try {
        await completed;
      } catch (error) {
        if (invalidRingState) {
          throw new Error("An alarm action requires an active ring.");
        }
        throw error;
      }
    } finally {
      database.close();
    }
  }

  async reconcileDue(now: number): Promise<{
    ring: AlarmWithItem[];
    logs: AlarmLogRecord[];
  }> {
    const responseTimeoutMs = await new ProfileRepository(
      this.databaseFactory(),
      this.databaseName,
    ).getAlarmRepeatTimeoutMs();
    const database = await createDatabase(
      this.databaseFactory(),
      this.databaseName,
    );
    try {
      const transaction = database.transaction(
        ["alarm", "alarm_log", "prescription_item"],
        "readwrite",
      );
      const completed = complete(transaction);
      let alarmRows: AlarmRecord[] = [];
      let itemRows: PrescriptionItemRecord[] = [];
      let readyRows = 0;
      const ring: AlarmWithItem[] = [];
      const logs: AlarmLogRecord[] = [];
      const rowsReady = new Promise<void>((resolve, reject) => {
        const processRows = () => {
          readyRows += 1;
          if (readyRows !== 2) return;
          for (const alarm of alarmRows) {
            if (!alarm.is_active || !alarm.next_fire_at) continue;
            const transition = advanceDueAlarm(alarm, now, responseTimeoutMs);
            if (
              transition.alarm.next_fire_at !== alarm.next_fire_at ||
              transition.alarm.repeat_count !== alarm.repeat_count ||
              transition.alarm.is_active !== alarm.is_active
            ) {
              transaction.objectStore("alarm").put(transition.alarm);
            }
            logs.push(...transition.logs);
            const item = itemRows.find(
              (record) => record.item_id === alarm.item_id,
            );
            if (item && transition.ringTimes.length > 0) {
              ring.push({ alarm: transition.alarm, item });
            }
          }
          for (const log of logs) {
            transaction.objectStore("alarm_log").add(log);
          }
          resolve();
        };
        const alarmsRequest = transaction
          .objectStore("alarm")
          .getAll() as IDBRequest<AlarmRecord[]>;
        const itemsRequest = transaction
          .objectStore("prescription_item")
          .getAll() as IDBRequest<PrescriptionItemRecord[]>;
        alarmsRequest.onsuccess = () => {
          alarmRows = alarmsRequest.result;
          processRows();
        };
        itemsRequest.onsuccess = () => {
          itemRows = itemsRequest.result;
          processRows();
        };
        alarmsRequest.onerror = () =>
          reject(
            alarmsRequest.error ??
              new Error("Alarm records could not be read."),
          );
        itemsRequest.onerror = () =>
          reject(
            itemsRequest.error ??
              new Error("Medicine records could not be read."),
          );
      });
      await Promise.all([rowsReady, completed]);
      return { ring, logs };
    } finally {
      database.close();
    }
  }
}
