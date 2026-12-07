// @vitest-environment node

import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";
import { createDatabase } from "@/lib/storage/database";
import { ProfileRepository } from "@/lib/storage/repositories";
import { ChatRepository } from "@/lib/storage/chat-repository";
import { VerificationRepository } from "@/lib/storage/verification-repository";
import {
  deleteTemporaryCapture,
  getTemporaryCapture,
  saveTemporaryCapture,
} from "@/lib/storage/capture-repository";

const databaseName = "rehbar-foundations-test";
let factory: IDBFactory;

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
