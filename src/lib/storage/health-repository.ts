import type {
  AlarmRecord,
  AlarmLogRecord,
  PrescriptionAggregate,
  PrescriptionItemRecord,
  PrescriptionRecord,
  SafetyWarningRecord,
} from "./health-records";
import { createDatabase, DATABASE_NAME, type StoreName } from "./database";

export interface CreatePrescriptionDraft {
  prescriptionId: string;
  capturedAt: string;
  doctorName: string | null;
  image: Blob | null;
  safetyStatus: "checked" | "not_checked";
  demonstration: boolean;
  items: PrescriptionItemRecord[];
  warnings: SafetyWarningRecord[];
}

const aggregateStores = [
  "prescription",
  "prescription_item",
  "safety_warning",
] as const satisfies readonly StoreName[];

function defaultFactory(factory?: IDBFactory): IDBFactory {
  const resolved =
    factory ?? (typeof window === "undefined" ? undefined : window.indexedDB);
  if (!resolved) throw new Error("Local health storage is unavailable.");
  return resolved;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

function transactionComplete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("IndexedDB transaction failed."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("IndexedDB transaction aborted."));
  });
}

function recordsForPrescription<T extends { prescription_id: string }>(
  records: T[],
  prescriptionId: string,
): T[] {
  return records.filter((record) => record.prescription_id === prescriptionId);
}

export class HealthRepository {
  constructor(
    private readonly factory?: IDBFactory,
    private readonly databaseName = DATABASE_NAME,
  ) {}

  private databaseFactory(): IDBFactory {
    return defaultFactory(this.factory);
  }

  async createDraft(input: CreatePrescriptionDraft): Promise<void> {
    const imageBytes = input.image ? await input.image.arrayBuffer() : null;
    const database = await createDatabase(
      this.databaseFactory(),
      this.databaseName,
    );
    try {
      const transaction = database.transaction(aggregateStores, "readwrite");
      const completed = transactionComplete(transaction);
      const prescription: PrescriptionRecord = {
        prescription_id: input.prescriptionId,
        user_id: "local-user",
        captured_at: input.capturedAt,
        confirmed_at: null,
        doctor_name: input.doctorName,
        image_blob: imageBytes,
        status: "draft",
        has_low_conf_fields: input.items.some((item) =>
          Object.values(item.field_confidence).includes("low"),
        ),
        safety_status: input.safetyStatus,
        safety_notice_acknowledged: false,
        safety_notice_spoken: false,
        demonstration: input.demonstration,
      };
      transaction.objectStore("prescription").add(prescription);
      for (const item of input.items) {
        transaction.objectStore("prescription_item").add(item);
      }
      for (const warning of input.warnings) {
        transaction.objectStore("safety_warning").add(warning);
      }
      await completed;
    } finally {
      database.close();
    }
  }

  async getPrescription(
    prescriptionId: string,
  ): Promise<PrescriptionAggregate | null> {
    const database = await createDatabase(
      this.databaseFactory(),
      this.databaseName,
    );
    try {
      const transaction = database.transaction(aggregateStores, "readonly");
      const completed = transactionComplete(transaction);
      const [prescription, allItems, allWarnings] = await Promise.all([
        requestResult(
          transaction.objectStore("prescription").get(prescriptionId),
        ),
        requestResult(transaction.objectStore("prescription_item").getAll()),
        requestResult(transaction.objectStore("safety_warning").getAll()),
        completed,
      ]).then(
        ([record, items, warnings]) => [record, items, warnings] as const,
      );
      if (!prescription) return null;
      return {
        prescription,
        items: recordsForPrescription(allItems, prescriptionId),
        warnings: recordsForPrescription(allWarnings, prescriptionId),
      };
    } finally {
      database.close();
    }
  }

  async confirmPrescription(aggregate: PrescriptionAggregate): Promise<void> {
    if (
      aggregate.prescription.status !== "confirmed" ||
      (aggregate.prescription.safety_status === "not_checked" &&
        (!aggregate.prescription.safety_notice_acknowledged ||
          !aggregate.prescription.safety_notice_spoken))
    ) {
      throw new Error("Prescription confirmation requirements are not met.");
    }

    const database = await createDatabase(
      this.databaseFactory(),
      this.databaseName,
    );
    try {
      const transaction = database.transaction(aggregateStores, "readwrite");
      const completed = transactionComplete(transaction);
      const prescriptionStore = transaction.objectStore("prescription");
      const itemsStore = transaction.objectStore("prescription_item");
      const warningsStore = transaction.objectStore("safety_warning");
      const existingRequest = prescriptionStore.get(
        aggregate.prescription.prescription_id,
      );
      existingRequest.onsuccess = () => {
        const existing = existingRequest.result as
          PrescriptionRecord | undefined;
        if (!existing || existing.status !== "draft") {
          transaction.abort();
          return;
        }
        const itemsRequest = itemsStore.getAll();
        const warningsRequest = warningsStore.getAll();
        itemsRequest.onsuccess = () => {
          for (const item of recordsForPrescription(
            itemsRequest.result as PrescriptionItemRecord[],
            aggregate.prescription.prescription_id,
          )) {
            itemsStore.delete(item.item_id);
          }
          for (const item of aggregate.items) itemsStore.put(item);
        };
        warningsRequest.onsuccess = () => {
          for (const warning of recordsForPrescription(
            warningsRequest.result as SafetyWarningRecord[],
            aggregate.prescription.prescription_id,
          )) {
            warningsStore.delete(warning.warning_id);
          }
          for (const warning of aggregate.warnings) warningsStore.put(warning);
        };
        prescriptionStore.put(aggregate.prescription);
      };
      try {
        await completed;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          throw new Error("Only a draft prescription can be confirmed.");
        }
        throw error;
      }
    } finally {
      database.close();
    }
  }

  async updateDraftReview(
    prescriptionId: string,
    items: PrescriptionItemRecord[],
    safetyStatus: "checked" | "not_checked",
    warnings: SafetyWarningRecord[],
  ): Promise<void> {
    if (
      items.some((item) => item.prescription_id !== prescriptionId) ||
      warnings.some((warning) => warning.prescription_id !== prescriptionId)
    ) {
      throw new Error("Review data does not belong to this prescription.");
    }

    const database = await createDatabase(
      this.databaseFactory(),
      this.databaseName,
    );
    try {
      const transaction = database.transaction(aggregateStores, "readwrite");
      const completed = transactionComplete(transaction);
      let existing: PrescriptionRecord | undefined;
      let storedItems: PrescriptionItemRecord[] = [];
      let storedWarnings: SafetyWarningRecord[] = [];
      let loaded = 0;
      let invalidDraft = false;
      const rowsReady = new Promise<void>((resolve) => {
        const processRows = () => {
          loaded += 1;
          if (loaded !== 3) return;
          const itemIds = new Set(storedItems.map((item) => item.item_id));
          const submittedItemIds = new Set(items.map((item) => item.item_id));
          const warningIds = new Set(
            warnings.map((warning) => warning.warning_id),
          );
          if (
            !existing ||
            existing.status !== "draft" ||
            items.length !== itemIds.size ||
            submittedItemIds.size !== items.length ||
            items.some((item) => !itemIds.has(item.item_id)) ||
            warningIds.size !== warnings.length
          ) {
            invalidDraft = true;
            transaction.abort();
            resolve();
            return;
          }

          const itemsStore = transaction.objectStore("prescription_item");
          const warningsStore = transaction.objectStore("safety_warning");
          for (const item of storedItems) itemsStore.delete(item.item_id);
          for (const item of items) itemsStore.put(item);
          for (const warning of storedWarnings) {
            warningsStore.delete(warning.warning_id);
          }
          for (const warning of warnings) warningsStore.put(warning);
          transaction.objectStore("prescription").put({
            ...existing,
            safety_status: safetyStatus,
            safety_notice_acknowledged: false,
            safety_notice_spoken: false,
            has_low_conf_fields: items.some((item) =>
              Object.values(item.field_confidence).includes("low"),
            ),
          } satisfies PrescriptionRecord);
          resolve();
        };
        const parentRequest = transaction
          .objectStore("prescription")
          .get(prescriptionId) as IDBRequest<PrescriptionRecord | undefined>;
        const itemsRequest = transaction
          .objectStore("prescription_item")
          .getAll() as IDBRequest<PrescriptionItemRecord[]>;
        const warningsRequest = transaction
          .objectStore("safety_warning")
          .getAll() as IDBRequest<SafetyWarningRecord[]>;
        parentRequest.onsuccess = () => {
          existing = parentRequest.result;
          processRows();
        };
        itemsRequest.onsuccess = () => {
          storedItems = recordsForPrescription(
            itemsRequest.result,
            prescriptionId,
          );
          processRows();
        };
        warningsRequest.onsuccess = () => {
          storedWarnings = recordsForPrescription(
            warningsRequest.result,
            prescriptionId,
          );
          processRows();
        };
      });
      try {
        await Promise.all([rowsReady, completed]);
      } catch (error) {
        if (invalidDraft) {
          throw new Error("Only a matching draft review can be updated.");
        }
        throw error;
      }
    } finally {
      database.close();
    }
  }

  async rejectDraft(prescriptionId: string): Promise<void> {
    const database = await createDatabase(
      this.databaseFactory(),
      this.databaseName,
    );
    try {
      const transaction = database.transaction(aggregateStores, "readwrite");
      const completed = transactionComplete(transaction);
      const prescriptions = transaction.objectStore("prescription");
      const items = transaction.objectStore("prescription_item");
      const warnings = transaction.objectStore("safety_warning");
      const parentRequest = prescriptions.get(prescriptionId);
      parentRequest.onsuccess = () => {
        const prescription = parentRequest.result as
          PrescriptionRecord | undefined;
        if (!prescription || prescription.status !== "draft") {
          transaction.abort();
          return;
        }
        const itemRequest = items.getAll();
        const warningRequest = warnings.getAll();
        itemRequest.onsuccess = () => {
          for (const item of recordsForPrescription(
            itemRequest.result as PrescriptionItemRecord[],
            prescriptionId,
          )) {
            items.delete(item.item_id);
          }
        };
        warningRequest.onsuccess = () => {
          for (const warning of recordsForPrescription(
            warningRequest.result as SafetyWarningRecord[],
            prescriptionId,
          )) {
            warnings.delete(warning.warning_id);
          }
        };
        prescriptions.delete(prescriptionId);
      };
      try {
        await completed;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          throw new Error("Only a draft prescription can be rejected.");
        }
        throw error;
      }
    } finally {
      database.close();
    }
  }

  async listConfirmed(): Promise<PrescriptionAggregate[]> {
    const database = await createDatabase(
      this.databaseFactory(),
      this.databaseName,
    );
    try {
      const transaction = database.transaction(aggregateStores, "readonly");
      const completed = transactionComplete(transaction);
      const [prescriptions, items, warnings] = await Promise.all([
        requestResult(transaction.objectStore("prescription").getAll()),
        requestResult(transaction.objectStore("prescription_item").getAll()),
        requestResult(transaction.objectStore("safety_warning").getAll()),
        completed,
      ]).then(
        ([records, allItems, allWarnings]) =>
          [records, allItems, allWarnings] as const,
      );
      return (prescriptions as PrescriptionRecord[])
        .filter((record) => record.status === "confirmed")
        .map((prescription) => ({
          prescription,
          items: recordsForPrescription(
            items as PrescriptionItemRecord[],
            prescription.prescription_id,
          ),
          warnings: recordsForPrescription(
            warnings as SafetyWarningRecord[],
            prescription.prescription_id,
          ),
        }));
    } finally {
      database.close();
    }
  }

  async deleteConfirmedPrescription(prescriptionId: string): Promise<void> {
    const database = await createDatabase(
      this.databaseFactory(),
      this.databaseName,
    );
    try {
      const transaction = database.transaction(
        [
          "prescription",
          "prescription_item",
          "safety_warning",
          "extraction_run",
          "medicine_box",
          "alarm",
          "alarm_log",
        ],
        "readwrite",
      );
      const completed = transactionComplete(transaction);
      const prescriptions = transaction.objectStore("prescription");
      const parentRequest = prescriptions.get(prescriptionId);
      let invalidConfirmedPrescription = false;
      parentRequest.onsuccess = () => {
        const prescription = parentRequest.result as
          PrescriptionRecord | undefined;
        if (!prescription || prescription.status !== "confirmed") {
          invalidConfirmedPrescription = true;
          transaction.abort();
          return;
        }

        const items = transaction.objectStore("prescription_item");
        const warnings = transaction.objectStore("safety_warning");
        const extractionRuns = transaction.objectStore("extraction_run");
        const medicineBoxes = transaction.objectStore("medicine_box");
        const alarms = transaction.objectStore("alarm");
        const alarmLogs = transaction.objectStore("alarm_log");
        const itemRequest = items.getAll();
        const warningRequest = warnings.getAll();
        const extractionRunRequest = extractionRuns.getAll();
        const medicineBoxRequest = medicineBoxes.getAll();
        const alarmRequest = alarms.getAll();
        const alarmLogRequest = alarmLogs.getAll();
        const requests = [
          itemRequest,
          warningRequest,
          extractionRunRequest,
          medicineBoxRequest,
          alarmRequest,
          alarmLogRequest,
        ];
        let loaded = 0;
        const deleteRelatedRecords = () => {
          loaded += 1;
          if (loaded !== requests.length) return;

          const itemRecords = itemRequest.result as PrescriptionItemRecord[];
          const itemIds = new Set(
            recordsForPrescription(itemRecords, prescriptionId).map(
              (item) => item.item_id,
            ),
          );
          const alarmIds = new Set(
            (alarmRequest.result as AlarmRecord[])
              .filter((alarm) => alarm.prescription_id === prescriptionId)
              .map((alarm) => alarm.alarm_id),
          );
          for (const itemId of itemIds) items.delete(itemId);
          for (const warning of recordsForPrescription(
            warningRequest.result as SafetyWarningRecord[],
            prescriptionId,
          )) {
            warnings.delete(warning.warning_id);
          }
          for (const run of extractionRunRequest.result as Array<{
            run_id: string;
            prescription_id: string;
          }>) {
            if (run.prescription_id === prescriptionId) {
              extractionRuns.delete(run.run_id);
            }
          }
          for (const box of medicineBoxRequest.result as Array<{
            box_id: string;
            item_id?: string | null;
            prescription_id?: string;
          }>) {
            if (
              box.prescription_id === prescriptionId ||
              (box.item_id != null && itemIds.has(box.item_id))
            ) {
              medicineBoxes.delete(box.box_id);
            }
          }
          for (const alarmId of alarmIds) alarms.delete(alarmId);
          for (const log of alarmLogRequest.result as AlarmLogRecord[]) {
            if (alarmIds.has(log.alarm_id)) alarmLogs.delete(log.log_id);
          }
          prescriptions.delete(prescriptionId);
        };
        for (const request of requests) {
          request.onsuccess = deleteRelatedRecords;
          request.onerror = () => transaction.abort();
        }
      };

      try {
        await completed;
      } catch (error) {
        if (invalidConfirmedPrescription) {
          throw new Error("Only a confirmed prescription can be deleted.");
        }
        if (error instanceof DOMException && error.name === "AbortError") {
          throw new Error("Only a confirmed prescription can be deleted.");
        }
        throw error;
      }
    } finally {
      database.close();
    }
  }

  async getAlarmLogs(alarmId: string): Promise<AlarmLogRecord[]> {
    const database = await createDatabase(
      this.databaseFactory(),
      this.databaseName,
    );
    try {
      const transaction = database.transaction("alarm_log", "readonly");
      const completed = transactionComplete(transaction);
      const records = (await requestResult(
        transaction.objectStore("alarm_log").getAll(),
      )) as AlarmLogRecord[];
      await completed;
      return records.filter((record) => record.alarm_id === alarmId);
    } finally {
      database.close();
    }
  }
}
