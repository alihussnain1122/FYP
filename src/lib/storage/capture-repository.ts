import { DATABASE_NAME } from "./database";
import { Repository } from "./repositories";

const temporaryIdPrefix = "temporary-capture:";

interface TemporaryCaptureRecord {
  prescription_id: string;
  image_blob: ArrayBuffer;
  image_mime_type: string;
  status: "draft";
  captured_at: string;
}

export interface TemporaryCapture {
  id: string;
  image: Blob;
}

function repository(
  factory?: IDBFactory,
  databaseName = DATABASE_NAME,
): Repository<TemporaryCaptureRecord> {
  const resolvedFactory =
    factory ?? (typeof window === "undefined" ? undefined : window.indexedDB);
  if (!resolvedFactory) {
    throw new Error("Local image storage is unavailable.");
  }
  return new Repository<TemporaryCaptureRecord>(
    resolvedFactory,
    "prescription",
    databaseName,
  );
}

export async function saveTemporaryCapture(
  image: Blob,
  factory?: IDBFactory,
  databaseName = DATABASE_NAME,
): Promise<TemporaryCapture> {
  await clearTemporaryCaptures(factory, databaseName);
  const id = `${temporaryIdPrefix}${crypto.randomUUID()}`;
  await repository(factory, databaseName).put({
    prescription_id: id,
    image_blob: await image.arrayBuffer(),
    image_mime_type: image.type,
    status: "draft",
    captured_at: new Date().toISOString(),
  });
  return { id, image };
}

export async function getTemporaryCapture(
  id: string,
  factory?: IDBFactory,
  databaseName = DATABASE_NAME,
): Promise<TemporaryCapture | null> {
  const record = await repository(factory, databaseName).get(id);
  if (
    !record ||
    !record.prescription_id.startsWith(temporaryIdPrefix) ||
    !(record.image_blob instanceof ArrayBuffer) ||
    typeof record.image_mime_type !== "string"
  ) {
    return null;
  }
  return {
    id,
    image: new Blob([record.image_blob], { type: record.image_mime_type }),
  };
}

export async function deleteTemporaryCapture(
  id: string,
  factory?: IDBFactory,
  databaseName = DATABASE_NAME,
): Promise<void> {
  if (!id.startsWith(temporaryIdPrefix)) {
    throw new Error("Only temporary capture records can be deleted here.");
  }
  await repository(factory, databaseName).delete(id);
}

export async function clearTemporaryCaptures(
  factory?: IDBFactory,
  databaseName = DATABASE_NAME,
): Promise<void> {
  const records = await repository(factory, databaseName).getAll();
  await Promise.all(
    records
      .filter((record) => record.prescription_id.startsWith(temporaryIdPrefix))
      .map((record) =>
        repository(factory, databaseName).delete(record.prescription_id),
      ),
  );
}
