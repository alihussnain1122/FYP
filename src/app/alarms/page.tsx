"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pictogram } from "@/components/pictograms/sprite";
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  StatusBanner,
} from "@/components/ui";
import {
  AlarmRepository,
  type AlarmWithItem,
} from "@/lib/alarms/alarm-repository";
import { karachiDate } from "@/lib/alarms/alarm-time";
import { useI18n } from "@/lib/i18n/provider";
import type { PrescriptionAggregate } from "@/lib/storage/health-records";
import { HealthRepository } from "@/lib/storage/health-repository";
import { AlarmCheckCard } from "@/components/alarms/alarm-check-card";
import { SpokenMessage } from "@/components/ui/spoken-message";
import { formatNumerals } from "@/lib/locale/digits";

export default function AlarmsPage() {
  const { messages, profile } = useI18n();
  const alarmsRepository = useMemo(() => new AlarmRepository(), []);
  const healthRepository = useMemo(() => new HealthRepository(), []);
  const [alarms, setAlarms] = useState<AlarmWithItem[]>([]);
  const [schedules, setSchedules] = useState<PrescriptionAggregate[]>([]);
  const [safetyStatuses, setSafetyStatuses] = useState<
    Record<string, "checked" | "not_checked">
  >({});
  const [permission, setPermission] = useState<
    NotificationPermission | "unsupported"
  >("default");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTime, setEditTime] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [today, setToday] = useState(() => karachiDate(Date.now()));

  const load = useCallback(async () => {
    const [alarmRows, confirmedSchedules] = await Promise.all([
      alarmsRepository.listWithItems(),
      healthRepository.listConfirmed(),
    ]);
    const notificationPermission: NotificationPermission | "unsupported" =
      typeof Notification === "undefined"
        ? "unsupported"
        : Notification.permission;
    return {
      alarms: alarmRows,
      schedules: confirmedSchedules,
      safetyStatuses: Object.fromEntries(
        confirmedSchedules.map(({ prescription }) => [
          prescription.prescription_id,
          prescription.safety_status,
        ]),
      ),
      today: karachiDate(Date.now()),
      permission: notificationPermission,
    };
  }, [alarmsRepository, healthRepository]);

  const applyLoadedData = useCallback(
    (data: Awaited<ReturnType<typeof load>>) => {
      setAlarms(data.alarms);
      setSchedules(data.schedules);
      setSafetyStatuses(data.safetyStatuses);
      setToday(data.today);
      setPermission(data.permission);
    },
    [],
  );

  useEffect(() => {
    let active = true;
    load()
      .then((data) => {
        if (active) applyLoadedData(data);
      })
      .catch(() => {
        if (active) {
          setError(messages.alarmLoadError);
          setLoadFailed(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyLoadedData, load, messages.alarmLoadError]);

  const retryLoading = async () => {
    setLoading(true);
    setError(null);
    setLoadFailed(false);
    try {
      applyLoadedData(await load());
    } catch {
      setError(messages.alarmLoadError);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const toggleAlarm = useCallback(
    async (row: AlarmWithItem, active: boolean) => {
      setError(null);
      try {
        await alarmsRepository.setActive(
          row.alarm.alarm_id,
          active,
          Date.now(),
        );
        applyLoadedData(await load());
      } catch {
        setError(messages.alarmUpdateError);
      }
    },
    [alarmsRepository, applyLoadedData, load, messages.alarmUpdateError],
  );

  const saveTime = useCallback(async () => {
    if (!editingId) return;
    setError(null);
    try {
      await alarmsRepository.editTime(editingId, editTime, Date.now());
      setEditingId(null);
      applyLoadedData(await load());
    } catch {
      setError(messages.alarmUpdateError);
    }
  }, [
    alarmsRepository,
    applyLoadedData,
    editTime,
    editingId,
    load,
    messages.alarmUpdateError,
  ]);

  const requestNotifications = useCallback(async () => {
    setError(null);
    try {
      if (!("Notification" in window)) {
        setPermission("unsupported");
        return;
      }
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === "denied") setError(messages.alarmNotificationsDenied);
    } catch {
      setError(messages.alarmNotificationsDenied);
    }
  }, [messages.alarmNotificationsDenied]);

  const activeToday = alarms.filter(
    ({ alarm }) =>
      alarm.is_active && alarm.start_date <= today && alarm.end_date >= today,
  ).length;

  if (loading) {
    return (
      <section aria-labelledby="alarms-title">
        <PageHeader title={messages.pageAlarms} titleId="alarms-title" />
        <p aria-live="polite">{messages.loading}</p>
        <SpokenMessage message={messages.loading} />
      </section>
    );
  }

  if (loadFailed) {
    return (
      <section aria-labelledby="alarms-title">
        <PageHeader title={messages.pageAlarms} titleId="alarms-title" />
        <StatusBanner speakable tone="danger">
          {error ?? messages.alarmLoadError}
        </StatusBanner>
        <Button onClick={() => void retryLoading()} variant="secondary">
          {messages.retry}
        </Button>
      </section>
    );
  }

  return (
    <section aria-labelledby="alarms-title" className="alarms-page">
      <PageHeader title={messages.pageAlarms} titleId="alarms-title" />
      {error ? (
        <StatusBanner speakable tone="caution">
          {error}
        </StatusBanner>
      ) : null}
      <Card className="alarm-today-count">
        <Pictogram
          className="alarm-today-count__icon"
          label={messages.alarmTodayCount}
          name="icon-alarm"
        />
        <p>{messages.alarmTodayCount}</p>
        <strong aria-live="polite">
          {formatNumerals(activeToday, profile?.numeral_style ?? "western")}
        </strong>
      </Card>

      {alarms.length > 0 ? (
        <div className="alarm-list" aria-label={messages.pageAlarms}>
          {alarms.map((row) => {
            const alarmId = row.alarm.alarm_id;
            return (
              <Card className="alarm-list__item" key={alarmId}>
                <div className="alarm-list__heading">
                  {row.alarm.box_image_blob ? (
                    <Pictogram
                      className="alarm-list__icon"
                      label={messages.alarmBoxPhoto}
                      name="icon-medicine-box"
                    />
                  ) : (
                    <Pictogram
                      className="alarm-list__icon"
                      label={messages.defaultMedicine}
                      name="icon-prescription"
                    />
                  )}
                  <div>
                    <h2>
                      {row.item.medicine_name ?? messages.defaultMedicine}
                    </h2>
                    <p>{row.item.quantity}</p>
                  </div>
                  <time>{row.alarm.alarm_time}</time>
                </div>
                {safetyStatuses[row.alarm.prescription_id] === "not_checked" ? (
                  <StatusBanner speakable tone="caution">
                    {messages.alarmSafetyNotChecked}
                  </StatusBanner>
                ) : null}
                <label className="toggle">
                  <span>
                    {row.alarm.is_active
                      ? messages.alarmActive
                      : messages.alarmInactive}
                  </span>
                  <input
                    checked={row.alarm.is_active}
                    onChange={(event) =>
                      void toggleAlarm(row, event.currentTarget.checked)
                    }
                    type="checkbox"
                  />
                </label>
                {editingId === alarmId ? (
                  <div className="alarm-edit-time">
                    <label className="field" htmlFor={`${alarmId}-edit-time`}>
                      <span className="field__label">
                        {messages.alarmEditTime}
                      </span>
                      <input
                        className="field__control"
                        id={`${alarmId}-edit-time`}
                        onChange={(event) =>
                          setEditTime(event.currentTarget.value)
                        }
                        type="time"
                        value={editTime}
                      />
                    </label>
                    <Button onClick={() => void saveTime()}>
                      {messages.alarmSaveTime}
                    </Button>
                  </div>
                ) : (
                  <Button
                    onClick={() => {
                      setEditingId(alarmId);
                      setEditTime(row.alarm.alarm_time);
                    }}
                    variant="secondary"
                  >
                    {messages.alarmEditTime}
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState icon="icon-alarm" title={messages.emptyAlarms} />
      )}

      <section aria-labelledby="confirmed-schedules-title">
        <h2 id="confirmed-schedules-title">{messages.alarmAddFromSchedule}</h2>
        {schedules.length === 0 ? (
          <p>{messages.alarmNoConfirmedSchedules}</p>
        ) : (
          <div className="confirmed-schedule-list">
            {schedules.map(({ prescription, items }) => (
              <Card
                className="confirmed-schedule-list__item"
                key={prescription.prescription_id}
              >
                <h3>
                  {items
                    .map((item) => item.medicine_name)
                    .filter(Boolean)
                    .join("، ")}
                </h3>
                {prescription.safety_status === "not_checked" ? (
                  <StatusBanner speakable tone="caution">
                    {messages.alarmSafetyNotChecked}
                  </StatusBanner>
                ) : null}
                <Link
                  className="button button--primary"
                  href={`/alarms/create/${encodeURIComponent(prescription.prescription_id)}`}
                >
                  {messages.alarmAddAction}
                </Link>
              </Card>
            ))}
          </div>
        )}
      </section>
      {permission !== "granted" ? (
        <Card className="alarm-notification-reminder">
          <p>
            {permission === "unsupported"
              ? messages.alarmNotificationsUnsupported
              : messages.alarmNotificationReminder}
          </p>
          <SpokenMessage
            message={
              permission === "unsupported"
                ? messages.alarmNotificationsUnsupported
                : messages.alarmNotificationReminder
            }
          />
          <p>{messages.alarmBackgroundLimit}</p>
          {permission !== "unsupported" ? (
            <Button
              disabled={permission === "denied"}
              onClick={() => void requestNotifications()}
              variant="secondary"
            >
              {messages.alarmEnableNotifications}
            </Button>
          ) : null}
        </Card>
      ) : (
        <StatusBanner tone="information">
          {messages.alarmNotificationsEnabled}
        </StatusBanner>
      )}
      <AlarmCheckCard />
    </section>
  );
}
