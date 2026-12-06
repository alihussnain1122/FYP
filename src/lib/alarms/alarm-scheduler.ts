import { AlarmRepository } from "./alarm-repository";

export const ALARM_DUE_EVENT = "rehbar:alarm-due";
export const ALARM_MISSED_EVENT = "rehbar:alarm-missed";
export const ALARM_SCHEDULER_ERROR_EVENT = "rehbar:alarm-scheduler-error";

interface AlarmDueDetail {
  alarmId: string;
}

interface AlarmMissedDetail {
  alarmId: string;
}

function dispatch<T>(name: string, detail: T): void {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

async function showLocalNotification(
  alarmId: string,
  medicineName: string | null,
  quantity: string | null,
  alarmTime: string,
): Promise<void> {
  if (
    !("Notification" in window) ||
    Notification.permission !== "granted" ||
    !("serviceWorker" in navigator)
  ) {
    return;
  }
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) return;
  await registration.showNotification("دوائی کا وقت", {
    body: [medicineName, quantity, alarmTime].filter(Boolean).join("، "),
    tag: `rehbar-alarm-${alarmId}`,
    data: {
      url: `/alarms/ring?alarmId=${encodeURIComponent(alarmId)}`,
    },
  });
}

export function startAlarmScheduler(
  repository = new AlarmRepository(),
): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running = false;
  let rerunRequested = false;

  const schedule = async () => {
    if (stopped) return;
    if (running) {
      rerunRequested = true;
      return;
    }
    running = true;
    if (timer !== null) clearTimeout(timer);
    timer = null;
    try {
      const now = Date.now();
      const due = await repository.reconcileDue(now);
      for (const { alarm, item } of due.ring) {
        dispatch<AlarmDueDetail>(ALARM_DUE_EVENT, {
          alarmId: alarm.alarm_id,
        });
        try {
          await showLocalNotification(
            alarm.alarm_id,
            item.medicine_name,
            item.quantity,
            alarm.alarm_time,
          );
        } catch {
          dispatch(ALARM_SCHEDULER_ERROR_EVENT, { code: "notification" });
        }
      }
      for (const log of due.logs) {
        if (log.user_action === "missed") {
          dispatch<AlarmMissedDetail>(ALARM_MISSED_EVENT, {
            alarmId: log.alarm_id,
          });
        }
      }
      const alarms = await repository.listWithItems();
      const nextFire = alarms
        .map(({ alarm }) =>
          alarm.is_active && alarm.next_fire_at
            ? Date.parse(alarm.next_fire_at)
            : Number.POSITIVE_INFINITY,
        )
        .reduce((earliest, value) => Math.min(earliest, value), Infinity);
      if (Number.isFinite(nextFire)) {
        const delay = Math.min(
          Math.max(0, nextFire - Date.now()),
          2_147_000_000,
        );
        timer = setTimeout(() => void schedule(), delay);
      }
    } catch {
      dispatch(ALARM_SCHEDULER_ERROR_EVENT, { code: "storage" });
      timer = setTimeout(() => void schedule(), 30_000);
    } finally {
      running = false;
      if (rerunRequested && !stopped) {
        rerunRequested = false;
        void schedule();
      }
    }
  };

  const refresh = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    void schedule();
  };

  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("focus", refresh);
  window.addEventListener("pageshow", refresh);
  window.addEventListener("online", refresh);
  void schedule();

  return () => {
    stopped = true;
    if (timer !== null) clearTimeout(timer);
    document.removeEventListener("visibilitychange", refresh);
    window.removeEventListener("focus", refresh);
    window.removeEventListener("pageshow", refresh);
    window.removeEventListener("online", refresh);
  };
}
