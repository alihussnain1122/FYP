import { createDatabase, DATABASE_NAME, type StoreName } from "./database";

export interface UserProfile {
  user_id: "local-user";
  preferred_language: "ur" | "en";
  voice_speed: number;
  wake_time: string | null;
  breakfast_time: string | null;
  lunch_time: string | null;
  dinner_time: string | null;
  sleep_time: string | null;
  created_at: string;
}

export class Repository<T extends object> {
  constructor(
    private readonly factory: IDBFactory,
    private readonly storeName: StoreName,
    private readonly databaseName = DATABASE_NAME,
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
    if (existing) {
      return existing;
    }

    const profile: UserProfile = {
      user_id: "local-user",
      preferred_language: "ur",
      voice_speed: 1,
      wake_time: null,
      breakfast_time: null,
      lunch_time: null,
      dinner_time: null,
      sleep_time: null,
      created_at: new Date().toISOString(),
    };
    await this.put(profile);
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
}
