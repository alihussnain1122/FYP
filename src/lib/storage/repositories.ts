import { createDatabase, DATABASE_NAME, type StoreName } from "./database";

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
    if (
      !Number.isFinite(next.voice_speed) ||
      next.voice_speed < 0.5 ||
      next.voice_speed > 2 ||
      !Number.isInteger(next.alarm_repeat_interval_minutes) ||
      next.alarm_repeat_interval_minutes < 1 ||
      next.alarm_repeat_interval_minutes > 30 ||
      !["western", "eastern"].includes(next.numeral_style) ||
      [
        next.wake_time,
        next.breakfast_time,
        next.lunch_time,
        next.dinner_time,
        next.sleep_time,
      ].some((time) => time !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
    ) {
      throw new Error("Profile settings are invalid.");
    }
    await this.put(next);
    return next;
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
