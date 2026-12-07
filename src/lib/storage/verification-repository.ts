import { createDatabase, DATABASE_NAME } from "./database";
import type { MedicineBoxRecord } from "./health-records";

function complete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Verification storage failed."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Verification storage aborted."));
  });
}

function read<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        request.error ?? new Error("Verification history could not be read."),
      );
  });
}

export class VerificationRepository {
  constructor(
    private readonly factory?: IDBFactory,
    private readonly databaseName = DATABASE_NAME,
  ) {}

  private getFactory(): IDBFactory {
    const factory =
      this.factory ??
      (typeof window === "undefined" ? undefined : window.indexedDB);
    if (!factory) throw new Error("Local verification storage is unavailable.");
    return factory;
  }

  async save(record: MedicineBoxRecord): Promise<void> {
    const database = await createDatabase(this.getFactory(), this.databaseName);
    try {
      const transaction = database.transaction("medicine_box", "readwrite");
      const completed = complete(transaction);
      transaction.objectStore("medicine_box").put(record);
      await completed;
    } finally {
      database.close();
    }
  }

  async list(prescriptionId?: string): Promise<MedicineBoxRecord[]> {
    const database = await createDatabase(this.getFactory(), this.databaseName);
    try {
      const transaction = database.transaction("medicine_box", "readonly");
      const completed = complete(transaction);
      const records = (await read(
        transaction.objectStore("medicine_box").getAll(),
      )) as MedicineBoxRecord[];
      await completed;
      return records
        .filter(
          (record) =>
            prescriptionId === undefined ||
            record.prescription_id === prescriptionId,
        )
        .sort((left, right) => right.checked_at.localeCompare(left.checked_at));
    } finally {
      database.close();
    }
  }
}
