"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import {
  AlarmRepository,
  type AlarmWithItem,
} from "@/lib/alarms/alarm-repository";
import { Button, Card, StatusBanner } from "@/components/ui";
import { useI18n } from "@/lib/i18n/provider";

function notificationStatus(): NotificationPermission | "unsupported" {
  return typeof Notification === "undefined"
    ? "unsupported"
    : Notification.permission;
}

function subscribeToNotificationPermission(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("focus", onChange);
  return () => window.removeEventListener("focus", onChange);
}

function getServerNotificationPermission():
  NotificationPermission | "unsupported" {
  return "default";
}

function subscribeToWakeLockSupport(): () => void {
  return () => {};
}

function getWakeLockSupport(): boolean {
  return (
    typeof navigator !== "undefined" &&
    "wakeLock" in navigator &&
    typeof navigator.wakeLock?.request === "function"
  );
}

function getServerWakeLockSupport(): boolean {
  return false;
}

function nextAlarmTime(alarms: AlarmWithItem[], locale: string): string | null {
  const next = alarms
    .map(({ alarm }) => alarm)
    .filter((alarm) => alarm.is_active && alarm.next_fire_at)
    .sort((a, b) =>
      (a.next_fire_at ?? "").localeCompare(b.next_fire_at ?? ""),
    )[0]?.next_fire_at;
  if (!next) return null;
  return new Intl.DateTimeFormat(locale === "ur" ? "ur-PK" : "en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Karachi",
  }).format(new Date(next));
}

export function AlarmCheckCard() {
  const router = useRouter();
  const { locale, messages } = useI18n();
  const repository = useMemo(() => new AlarmRepository(), []);
  const permission = useSyncExternalStore(
    subscribeToNotificationPermission,
    notificationStatus,
    getServerNotificationPermission,
  );
  const [soundUnlocked, setSoundUnlocked] = useState(false);
  const wakeLockSupported = useSyncExternalStore(
    subscribeToWakeLockSupport,
    getWakeLockSupport,
    getServerWakeLockSupport,
  );
  const [nextScheduled, setNextScheduled] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testScheduled, setTestScheduled] = useState(false);
  const testTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (testTimer.current !== null) {
        window.clearTimeout(testTimer.current);
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;
    repository
      .listWithItems()
      .then((alarms) => {
        if (active) setNextScheduled(nextAlarmTime(alarms, locale));
      })
      .catch(() => {
        if (active) setError(messages.alarmUpdateError);
      });
    return () => {
      active = false;
    };
  }, [locale, messages.alarmUpdateError, repository]);

  const testAlarm = useCallback(async () => {
    setError(null);
    const AudioContextConstructor = window.AudioContext;
    if (AudioContextConstructor) {
      const context = new AudioContextConstructor();
      try {
        if (context.state === "suspended") await context.resume();
        setSoundUnlocked(context.state === "running");
      } catch {
        setSoundUnlocked(false);
      } finally {
        await context.close();
      }
    } else {
      setSoundUnlocked(false);
    }

    setTestScheduled(true);
    testTimer.current = window.setTimeout(() => {
      testTimer.current = null;
      router.push("/alarms/ring?test=1");
    }, 10_000);
  }, [router]);

  const permissionMessage =
    permission === "granted"
      ? messages.alarmPermissionGranted
      : permission === "denied"
        ? messages.alarmPermissionDenied
        : permission === "unsupported"
          ? messages.alarmPermissionUnsupported
          : messages.alarmPermissionDefault;

  return (
    <Card className="alarm-check-card">
      <h2>{messages.alarmCheckTitle}</h2>
      <p>
        {messages.alarmCheckPermission}: {permissionMessage}
      </p>
      <p>
        {messages.alarmCheckSound}:{" "}
        {soundUnlocked
          ? messages.alarmSoundUnlocked
          : messages.alarmSoundNotUnlocked}
      </p>
      <p>
        {messages.alarmCheckWakeLock}:{" "}
        {wakeLockSupported
          ? messages.alarmWakeLockSupported
          : messages.alarmWakeLockUnsupported}
      </p>
      <p>
        {messages.alarmCheckNext}: {nextScheduled ?? messages.alarmCheckNoNext}
      </p>
      <p>{messages.alarmBackgroundLimit}</p>
      <Button
        disabled={testScheduled}
        onClick={() => void testAlarm()}
        variant="secondary"
      >
        {messages.alarmTestAction}
      </Button>
      {testScheduled ? (
        <StatusBanner tone="information">
          {messages.alarmTestScheduled}
        </StatusBanner>
      ) : null}
      {error ? <StatusBanner tone="danger">{error}</StatusBanner> : null}
    </Card>
  );
}
