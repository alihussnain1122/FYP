import { createDatabase, DATABASE_NAME } from "./database";
import type { ChatMessageRecord } from "./health-records";

function complete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Chat storage failed."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Chat storage was aborted."));
  });
}

function read<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Chat history could not be read."));
  });
}

export class ChatRepository {
  constructor(
    private readonly factory?: IDBFactory,
    private readonly databaseName = DATABASE_NAME,
  ) {}

  private getFactory(): IDBFactory {
    const factory =
      this.factory ??
      (typeof window === "undefined" ? undefined : window.indexedDB);
    if (!factory) throw new Error("Local chat storage is unavailable.");
    return factory;
  }

  async appendExchange(
    userMessage: ChatMessageRecord,
    assistantMessage: ChatMessageRecord,
  ): Promise<void> {
    if (userMessage.role !== "user" || assistantMessage.role !== "assistant") {
      throw new Error(
        "A chat exchange must contain a user and assistant turn.",
      );
    }
    const database = await createDatabase(this.getFactory(), this.databaseName);
    try {
      const transaction = database.transaction("chat_message", "readwrite");
      const completed = complete(transaction);
      const store = transaction.objectStore("chat_message");
      store.add(userMessage);
      store.add(assistantMessage);
      await completed;
    } finally {
      database.close();
    }
  }

  async list(): Promise<ChatMessageRecord[]> {
    const database = await createDatabase(this.getFactory(), this.databaseName);
    try {
      const transaction = database.transaction("chat_message", "readonly");
      const completed = complete(transaction);
      const records = await read(
        transaction.objectStore("chat_message").getAll(),
      );
      await completed;
      return (records as ChatMessageRecord[]).sort((left, right) =>
        left.created_at.localeCompare(right.created_at),
      );
    } finally {
      database.close();
    }
  }

  async clear(): Promise<void> {
    const database = await createDatabase(this.getFactory(), this.databaseName);
    try {
      const transaction = database.transaction("chat_message", "readwrite");
      const completed = complete(transaction);
      transaction.objectStore("chat_message").clear();
      await completed;
    } finally {
      database.close();
    }
  }
}
