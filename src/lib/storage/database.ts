export const DATABASE_NAME = "rehbar-e-sehat";
export const DATABASE_VERSION = 5;

const stores = {
  user_profile: "user_id",
  prescription: "prescription_id",
  extraction_run: "run_id",
  prescription_item: "item_id",
  safety_warning: "warning_id",
  medicine_reference: "medicine_id",
  interaction_rule: "rule_id",
  medicine_box: "box_id",
  alarm: "alarm_id",
  alarm_log: "log_id",
  chat_message: "message_id",
} as const;

export type StoreName = keyof typeof stores;

export function createDatabase(
  factory: IDBFactory,
  name = DATABASE_NAME,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(name, DATABASE_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;
      const transaction = request.transaction;

      if (!transaction) {
        request.onerror = () => reject(new Error("Database migration failed."));
        return;
      }

      createStores(database);
      addIndex(transaction, "prescription", "status", "status");
      addIndex(transaction, "prescription", "captured_at", "captured_at");
      addIndex(
        transaction,
        "prescription_item",
        "prescription_id",
        "prescription_id",
      );
      addIndex(
        transaction,
        "safety_warning",
        "prescription_id",
        "prescription_id",
      );
      addIndex(transaction, "alarm", "alarm_time", "alarm_time");
      addIndex(transaction, "alarm", "is_active", "is_active");
      addIndex(transaction, "alarm", "prescription_id", "prescription_id");
      addIndex(transaction, "alarm", "next_fire_at", "next_fire_at");
      addIndex(transaction, "alarm_log", "alarm_id", "alarm_id");
      addIndex(transaction, "chat_message", "created_at", "created_at");
      addIndex(transaction, "medicine_box", "item_id", "item_id");
      addIndex(
        transaction,
        "medicine_box",
        "prescription_id",
        "prescription_id",
      );
    };

    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () =>
      reject(request.error ?? new Error("Unable to open database."));
    request.onblocked = () =>
      reject(new Error("Database upgrade is blocked by another tab."));
  });
}

function createStores(database: IDBDatabase): void {
  for (const [name, keyPath] of Object.entries(stores)) {
    if (!database.objectStoreNames.contains(name)) {
      database.createObjectStore(name, { keyPath });
    }
  }
}

function addIndex(
  transaction: IDBTransaction,
  storeName: StoreName,
  indexName: string,
  keyPath: string,
): void {
  const store = transaction.objectStore(storeName);
  if (!store.indexNames.contains(indexName)) {
    store.createIndex(indexName, keyPath);
  }
}
