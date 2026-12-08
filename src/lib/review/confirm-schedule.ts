import { AlarmRepository } from "@/lib/alarms/alarm-repository";
import {
  createDateRange,
  MedicationAlarm,
} from "@/lib/alarms/medication-alarm";
import { getFirstDoseDate } from "@/lib/alarms/alarm-time";
import type { AlarmRecord } from "@/lib/storage/health-records";
import { HealthRepository } from "@/lib/storage/health-repository";
import type { DoseSlot } from "@/lib/alarms/frequency";
import {
  MedicationSchedule,
  type ScheduleConfirmation,
} from "./medication-schedule";

export async function confirmReviewSchedule(
  command: ScheduleConfirmation,
  repository = new HealthRepository(),
): Promise<void> {
  await new MedicationSchedule(repository).confirmSchedule(command);
}

export interface ConfirmedAlarmPlan {
  itemId: string;
  times: string[];
  doseSlots?: Array<DoseSlot | null>;
  boxImage: ArrayBuffer | null;
}

export async function createAlarmsFromConfirmedSchedule(input: {
  prescriptionId: string;
  plans: ConfirmedAlarmPlan[];
  now: number;
  healthRepository?: HealthRepository;
  alarmRepository?: AlarmRepository;
}): Promise<AlarmRecord[]> {
  const healthRepository = input.healthRepository ?? new HealthRepository();
  const alarmRepository = input.alarmRepository ?? new AlarmRepository();
  const aggregate = await healthRepository.getPrescription(
    input.prescriptionId,
  );
  if (!aggregate || aggregate.prescription.status !== "confirmed") {
    throw new Error("Alarms can only be created from a confirmed schedule.");
  }

  const records = input.plans.flatMap((plan) => {
    const item = aggregate.items.find(
      (candidate) => candidate.item_id === plan.itemId,
    );
    if (!item || !item.user_verified) {
      throw new Error("The confirmed schedule item is unavailable.");
    }
    if (item.duration_days === null) {
      throw new Error("A duration is required before creating alarms.");
    }
    const durationDays = item.duration_days;
    const today = new Date(input.now + 5 * 60 * 60_000)
      .toISOString()
      .slice(0, 10);
    return plan.times.map((time, index) => {
      const startDate = getFirstDoseDate(time, today, input.now);
      const { endDate } = createDateRange(startDate, durationDays);
      return MedicationAlarm.createAlarm(
        aggregate.prescription,
        item,
        {
          alarmId: crypto.randomUUID(),
          alarmTime: time,
          doseSlot: plan.doseSlots?.[index] ?? null,
          startDate,
          endDate,
          boxImage: plan.boxImage,
          now: input.now,
        },
        true,
      );
    });
  });

  if (records.length === 0) {
    throw new Error("At least one alarm time is required.");
  }
  await alarmRepository.createFromConfirmedPrescription(
    input.prescriptionId,
    records,
  );
  return records;
}
