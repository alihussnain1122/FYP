import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";
import { createDatabase } from "@/lib/storage/database";
import { ProfileRepository } from "@/lib/storage/repositories";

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
});
