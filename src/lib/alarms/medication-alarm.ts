import type {
  AlarmRecord,
  PrescriptionItemRecord,
  PrescriptionRecord,
} from "@/lib/storage/health-records";
import {
  addCalendarDays,
  findNextDailyOccurrence,
  timestampForKarachiDateTime,
} from "./alarm-time";

export interface CreateAlarmInput {
  alarmId: string;
  alarmTime: string;
  doseSlot?: "morning" | "noon" | "evening" | "night" | null;
  startDate: string;
  endDate: string;
  boxImage: ArrayBuffer | null;
  now: number;
}

export class MedicationAlarm {
  static createAlarm(
    prescription: PrescriptionRecord,
    item: PrescriptionItemRecord,
    input: CreateAlarmInput,
    explicitUserConfirmation: boolean,
  ): AlarmRecord {
    if (prescription.status !== "confirmed" || !item.user_verified) {
      throw new Error("Alarms require a confirmed, verified schedule.");
    }
    if (!explicitUserConfirmation) {
      throw new Error("Creating an alarm requires an explicit user action.");
    }
    if (item.prescription_id !== prescription.prescription_id) {
      throw new Error("The medicine does not belong to this prescription.");
    }
    if (!item.medicine_name || !item.quantity) {
      throw new Error("Alarm details are incomplete.");
    }
    if (
      timestampForKarachiDateTime(input.startDate, input.alarmTime) === null ||
      input.startDate > input.endDate ||
      !Number.isFinite(input.now)
    ) {
      throw new Error("Alarm timing is invalid.");
    }

    const nextFireAt = findNextDailyOccurrence(
      input.alarmTime,
      input.startDate,
      input.endDate,
      input.now,
    );

    return {
      alarm_id: input.alarmId,
      prescription_id: prescription.prescription_id,
      item_id: item.item_id,
      box_id: null,
      alarm_time: input.alarmTime,
      dose_slot: input.doseSlot ?? null,
      repeat_days: "daily",
      voice_text_ur: `${item.medicine_name}، ${item.quantity}`,
      is_confirmed: true,
      is_active: nextFireAt !== null,
      start_date: input.startDate,
      end_date: input.endDate,
      timezone: "Asia/Karachi",
      next_fire_at:
        nextFireAt === null ? null : new Date(nextFireAt).toISOString(),
      next_fire_reason: "dose",
      repeat_count: 0,
      last_triggered_at: null,
      box_image_blob: input.boxImage,
    };
  }
}

export function createDateRange(
  startDate: string,
  durationDays: number,
): {
  startDate: string;
  endDate: string;
} {
  if (!Number.isInteger(durationDays) || durationDays < 1) {
    throw new Error("A positive whole number of days is required.");
  }
  return {
    startDate,
    endDate: addCalendarDays(startDate, durationDays - 1),
  };
}
