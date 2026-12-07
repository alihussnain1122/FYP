import type { AlarmLogRecord, AlarmRecord } from "@/lib/storage/health-records";
import { findNextDailyOccurrence } from "./alarm-time";

export const RESPONSE_TIMEOUT_MS = 5 * 60_000;
export const SNOOZE_DURATION_MS = 10 * 60_000;
export const MAX_UNANSWERED_REPEATS = 3;

export interface DueAlarmState {
  alarm: AlarmRecord;
  ringTimes: string[];
  logs: AlarmLogRecord[];
}

function logRecord(
  alarmId: string,
  triggeredAt: string,
  action: AlarmLogRecord["user_action"],
): AlarmLogRecord {
  return {
    log_id: `${alarmId}:${triggeredAt}:${action}`,
    alarm_id: alarmId,
    triggered_at: triggeredAt,
    user_action: action,
  };
}

export function advanceDueAlarm(
  original: AlarmRecord,
  now: number,
  responseTimeoutMs = RESPONSE_TIMEOUT_MS,
): DueAlarmState {
  let alarm = { ...original };
  const ringTimes: string[] = [];
  const logs: AlarmLogRecord[] = [];
  let nextFire = alarm.next_fire_at
    ? Date.parse(alarm.next_fire_at)
    : Number.POSITIVE_INFINITY;
  let iterations = 0;

  while (alarm.is_active && nextFire <= now && iterations < 20) {
    iterations += 1;
    const scheduledAt = new Date(nextFire).toISOString();
    if (alarm.next_fire_reason === "response_timeout") {
      if (alarm.repeat_count >= MAX_UNANSWERED_REPEATS) {
        logs.push(logRecord(alarm.alarm_id, scheduledAt, "missed"));
        const nextDose = findNextDailyOccurrence(
          alarm.alarm_time,
          alarm.start_date,
          alarm.end_date,
          now,
        );
        alarm = {
          ...alarm,
          is_active: nextDose !== null,
          next_fire_at:
            nextDose === null ? null : new Date(nextDose).toISOString(),
          next_fire_reason: "dose",
          repeat_count: 0,
          last_triggered_at: null,
        };
        break;
      }

      alarm = {
        ...alarm,
        repeat_count: alarm.repeat_count + 1,
        last_triggered_at: scheduledAt,
        next_fire_at: new Date(nextFire + responseTimeoutMs).toISOString(),
      };
      ringTimes.push(scheduledAt);
    } else {
      alarm = {
        ...alarm,
        last_triggered_at: scheduledAt,
        next_fire_reason: "response_timeout",
        next_fire_at: new Date(nextFire + responseTimeoutMs).toISOString(),
      };
      ringTimes.push(scheduledAt);
    }

    nextFire = alarm.next_fire_at
      ? Date.parse(alarm.next_fire_at)
      : Number.POSITIVE_INFINITY;
  }

  return { alarm, ringTimes, logs };
}

export function recordAlarmAction(
  original: AlarmRecord,
  action: "taken" | "snoozed",
  now: number,
): DueAlarmState {
  const timestamp = new Date(now).toISOString();
  const log = logRecord(original.alarm_id, timestamp, action);

  if (action === "snoozed") {
    return {
      alarm: {
        ...original,
        is_active: true,
        next_fire_at: new Date(now + SNOOZE_DURATION_MS).toISOString(),
        next_fire_reason: "snooze",
        repeat_count: 0,
        last_triggered_at: timestamp,
      },
      ringTimes: [],
      logs: [log],
    };
  }

  const nextDose = findNextDailyOccurrence(
    original.alarm_time,
    original.start_date,
    original.end_date,
    now,
  );
  return {
    alarm: {
      ...original,
      is_active: nextDose !== null,
      next_fire_at: nextDose === null ? null : new Date(nextDose).toISOString(),
      next_fire_reason: "dose",
      repeat_count: 0,
      last_triggered_at: null,
    },
    ringTimes: [],
    logs: [log],
  };
}
