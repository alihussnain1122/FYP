"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { AlarmRepository } from "@/lib/alarms/alarm-repository";
import {
  getDoseTime,
  parseFrequency,
  type DailyTimePreferences,
  type DoseSlot,
} from "@/lib/alarms/frequency";
import { HealthRepository } from "@/lib/storage/health-repository";
import {
  Button,
  Card,
  ModalConfirmation,
  PageHeader,
  SegmentedControl,
  StatusBanner,
  TimePicker,
} from "@/components/ui";
import { useI18n } from "@/lib/i18n/provider";
import type {
  ConfirmedAlarmTimeChange,
  UserProfileSettings,
} from "@/lib/storage/repositories";
import { ProfileRepository } from "@/lib/storage/repositories";
import { formatNumerals } from "@/lib/locale/digits";
import { SpokenMessage } from "@/components/ui/spoken-message";

const InstallCard = dynamic(
  () =>
    import("@/components/pwa/install-card").then(
      (module) => module.InstallCard,
    ),
  { loading: () => null },
);
const VoiceCheckCard = dynamic(
  () =>
    import("@/components/profile/voice-check-card").then(
      (module) => module.VoiceCheckCard,
    ),
  { loading: () => null },
);
const AlarmCheckCard = dynamic(
  () =>
    import("@/components/alarms/alarm-check-card").then(
      (module) => module.AlarmCheckCard,
    ),
  { loading: () => null },
);
const UsabilityModeCard = dynamic(
  () =>
    import("@/components/profile/usability-mode-card").then(
      (module) => module.UsabilityModeCard,
    ),
  { loading: () => null },
);

interface AnchorAlarmChange extends ConfirmedAlarmTimeChange {
  medicine_name: string;
  old_time: string;
}

const anchorTimeKeys = [
  "wake_time",
  "breakfast_time",
  "lunch_time",
  "dinner_time",
  "sleep_time",
] as const;

export default function ProfilePage() {
  const { locale, messages, changeLocale, profile, saveProfileSettings } =
    useI18n();
  const [settings, setSettings] = useState<UserProfileSettings | null>(null);
  const currentSettings: UserProfileSettings = {
    ...(profile ?? {}),
    ...(settings ?? {}),
  };
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pendingAnchorSave, setPendingAnchorSave] = useState<{
    settings: UserProfileSettings;
    changes: AnchorAlarmChange[];
  } | null>(null);

  function preferencesFor(values: UserProfileSettings): DailyTimePreferences {
    return {
      wake_time: values.wake_time ?? "",
      breakfast_time: values.breakfast_time ?? "",
      lunch_time: values.lunch_time ?? "",
      dinner_time: values.dinner_time ?? "",
      sleep_time: values.sleep_time ?? "",
    };
  }

  async function findAnchorChanges(
    values: UserProfileSettings,
  ): Promise<AnchorAlarmChange[]> {
    const [alarms, confirmedSchedules] = await Promise.all([
      new AlarmRepository().listWithItems(),
      new HealthRepository().listConfirmed(),
    ]);
    const confirmedIds = new Set(
      confirmedSchedules.map(
        ({ prescription }) => prescription.prescription_id,
      ),
    );
    const preferences = preferencesFor(values);
    const previousPreferences = preferencesFor(profile ?? {});
    const changes: AnchorAlarmChange[] = [];

    for (const { prescription, items } of confirmedSchedules) {
      const activeForSchedule = alarms.filter(
        ({ alarm }) =>
          alarm.is_active &&
          alarm.prescription_id === prescription.prescription_id,
      );
      for (const item of items) {
        const itemAlarms = activeForSchedule
          .filter(({ alarm }) => alarm.item_id === item.item_id)
          .sort((a, b) => a.alarm.alarm_time.localeCompare(b.alarm.alarm_time));
        if (itemAlarms.length === 0) continue;
        const slots = parseFrequency(item.frequency);
        if (!slots) continue;
        const unmatchedSlots = [...slots];
        for (const row of itemAlarms) {
          let doseSlot: DoseSlot | null = row.alarm.dose_slot ?? null;
          if (!doseSlot) {
            const matchingIndex = unmatchedSlots.findIndex(
              (slot) =>
                getDoseTime(slot, item.food_timing, previousPreferences) ===
                row.alarm.alarm_time,
            );
            doseSlot =
              matchingIndex >= 0
                ? (unmatchedSlots.splice(matchingIndex, 1)[0] ?? null)
                : (unmatchedSlots.shift() ?? null);
          }
          if (!doseSlot || !confirmedIds.has(row.alarm.prescription_id)) {
            continue;
          }
          const alarmTime = getDoseTime(
            doseSlot,
            item.food_timing,
            preferences,
          );
          if (!alarmTime || !/^([01]\d|2[0-3]):[0-5]\d$/.test(alarmTime)) {
            continue;
          }
          if (alarmTime !== row.alarm.alarm_time) {
            changes.push({
              alarm_id: row.alarm.alarm_id,
              expected_alarm_time: row.alarm.alarm_time,
              alarm_time: alarmTime,
              old_time: row.alarm.alarm_time,
              medicine_name: item.medicine_name ?? messages.defaultMedicine,
            });
          }
        }
      }
    }
    return changes;
  }

  async function persistSettings(
    values: UserProfileSettings,
    changes: AnchorAlarmChange[] = [],
  ) {
    const profileRepository = new ProfileRepository(window.indexedDB);
    await profileRepository.saveSettingsAndRecomputeConfirmedAlarms(
      values,
      changes.map(({ alarm_id, old_time, alarm_time }) => ({
        alarm_id,
        expected_alarm_time: old_time,
        alarm_time,
      })),
      Date.now(),
    );
    setPendingAnchorSave(null);
    setSaved(true);
  }

  async function saveSettings() {
    setError(null);
    setSaved(false);
    try {
      if (!profile) throw new Error("Profile is not ready.");
      const anchorsChanged = anchorTimeKeys.some(
        (key) => profile[key] !== currentSettings[key],
      );
      if (anchorsChanged) {
        const changes = await findAnchorChanges(currentSettings);
        if (changes.length > 0) {
          setPendingAnchorSave({ settings: currentSettings, changes });
          return;
        }
      }
      await saveProfileSettings(currentSettings);
      setSaved(true);
    } catch {
      setError(messages.profileTimeRecalcError);
    }
  }

  async function confirmAnchorChanges() {
    if (!pendingAnchorSave) return;
    setError(null);
    try {
      await persistSettings(
        pendingAnchorSave.settings,
        pendingAnchorSave.changes,
      );
      setPendingAnchorSave(null);
    } catch {
      setError(messages.profileTimeRecalcError);
    }
  }

  async function deleteAllData() {
    if (deleting) return;
    setDeleting(true);
    setError(null);
    try {
      const { ProfileRepository } = await import("@/lib/storage/repositories");
      await new ProfileRepository(window.indexedDB).deleteAllData();
      window.location.reload();
    } catch {
      setError(messages.profileDeleteAllError);
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  const setTime = (
    key:
      | "wake_time"
      | "breakfast_time"
      | "lunch_time"
      | "dinner_time"
      | "sleep_time",
    value: string,
  ) => {
    setSettings((current) => ({
      ...profile,
      ...current,
      [key]: value || null,
    }));
  };

  return (
    <section aria-labelledby="profile-title" className="profile-page">
      <PageHeader title={messages.pageProfile} titleId="profile-title" />
      {!profile ? (
        <div aria-live="polite">
          <p>{messages.loading}</p>
          <SpokenMessage message={messages.loading} />
        </div>
      ) : null}
      {error ? <StatusBanner tone="danger">{error}</StatusBanner> : null}
      {saved ? (
        <StatusBanner tone="information">{messages.toastSaved}</StatusBanner>
      ) : null}
      <div className="settings-group">
        <h2>{messages.language}</h2>
        <SegmentedControl
          label={messages.language}
          onChange={(value) => {
            if (value === "ur" || value === "en") void changeLocale(value);
          }}
          options={[
            { value: "ur", label: messages.languageUrdu },
            { value: "en", label: messages.languageEnglish },
          ]}
          value={locale}
        />
      </div>
      <Card className="profile-settings">
        <h2>{messages.profileVoiceSpeed}</h2>
        <label className="field" htmlFor="voice-speed">
          <span className="field__label">{messages.profileVoiceSpeed}</span>
          <input
            className="field__control"
            id="voice-speed"
            max="2"
            min="0.5"
            onChange={(event) =>
              setSettings((current) => ({
                ...profile,
                ...current,
                voice_speed: Number(event.currentTarget.value),
              }))
            }
            step="0.1"
            type="range"
            value={currentSettings.voice_speed ?? 1}
          />
          <output htmlFor="voice-speed">
            {formatNumerals(
              currentSettings.voice_speed ?? 1,
              currentSettings.numeral_style ?? "western",
            )}
          </output>
        </label>
        <SegmentedControl
          label={messages.profileNumeralStyle}
          onChange={(value) => {
            if (value === "western" || value === "eastern") {
              setSettings((current) => ({
                ...profile,
                ...current,
                numeral_style: value,
              }));
            }
          }}
          options={[
            { value: "western", label: `123 (${messages.profileWestern})` },
            { value: "eastern", label: `١٢٣ (${messages.profileEastern})` },
          ]}
          value={currentSettings.numeral_style ?? "western"}
        />
      </Card>
      <VoiceCheckCard />
      <AlarmCheckCard />
      <Card className="profile-settings">
        <h2>{messages.alarmPreferencesTitle}</h2>
        <p>{messages.profileScheduleAnchorNotice}</p>
        <TimePicker
          id="profile-wake-time"
          label={messages.alarmWakeTime}
          onChange={(value) => setTime("wake_time", value)}
          value={currentSettings.wake_time ?? ""}
        />
        <TimePicker
          id="profile-breakfast-time"
          label={messages.alarmBreakfastTime}
          onChange={(value) => setTime("breakfast_time", value)}
          value={currentSettings.breakfast_time ?? ""}
        />
        <TimePicker
          id="profile-lunch-time"
          label={messages.alarmLunchTime}
          onChange={(value) => setTime("lunch_time", value)}
          value={currentSettings.lunch_time ?? ""}
        />
        <TimePicker
          id="profile-dinner-time"
          label={messages.alarmDinnerTime}
          onChange={(value) => setTime("dinner_time", value)}
          value={currentSettings.dinner_time ?? ""}
        />
        <TimePicker
          id="profile-sleep-time"
          label={messages.alarmSleepTime}
          onChange={(value) => setTime("sleep_time", value)}
          value={currentSettings.sleep_time ?? ""}
        />
        <label className="field" htmlFor="alarm-repeat-interval">
          <span className="field__label">{messages.profileRepeatInterval}</span>
          <input
            className="field__control"
            id="alarm-repeat-interval"
            max="30"
            min="1"
            onChange={(event) =>
              setSettings((current) => ({
                ...profile,
                ...current,
                alarm_repeat_interval_minutes: Number(
                  event.currentTarget.value,
                ),
              }))
            }
            type="number"
            value={currentSettings.alarm_repeat_interval_minutes ?? 5}
          />
          <span>{messages.profileRepeatIntervalDetail}</span>
        </label>
        <Button disabled={!profile} onClick={() => void saveSettings()}>
          {messages.profileSaveSettings}
        </Button>
      </Card>
      <InstallCard />
      <UsabilityModeCard />
      <Card className="profile-information">
        <h2>{messages.profilePrivacyTitle}</h2>
        <p>{messages.profilePrivacyNotice}</p>
        <h2>{messages.profileDisclaimerTitle}</h2>
        <p>{messages.profileDisclaimer}</p>
        <h2>{messages.profileAboutTitle}</h2>
        <p>{messages.profileAbout}</p>
      </Card>
      <Card className="profile-delete-data">
        <h2>{messages.profileDeleteAllTitle}</h2>
        <p>{messages.profileDeleteAllDescription}</p>
        <Button onClick={() => setConfirmDelete(true)} variant="destructive">
          {messages.profileDeleteAllAction}
        </Button>
      </Card>
      {confirmDelete ? (
        <ModalConfirmation
          cancelLabel={messages.cancel}
          confirmLabel={
            deleting
              ? messages.profileDeletingData
              : messages.profileDeleteAllAction
          }
          description={messages.profileDeleteAllDescription}
          onCancel={() => {
            if (!deleting) setConfirmDelete(false);
          }}
          onConfirm={() => void deleteAllData()}
          title={messages.profileDeleteAllTitle}
        />
      ) : null}
      {pendingAnchorSave ? (
        <ModalConfirmation
          cancelLabel={messages.cancel}
          confirmLabel={messages.confirm}
          description={[
            messages.profileTimeRecalcDescription,
            ...pendingAnchorSave.changes.map((change) =>
              messages.profileTimeRecalcEntry
                .replace("{medicine}", change.medicine_name)
                .replace("{oldTime}", change.old_time)
                .replace("{newTime}", change.alarm_time),
            ),
          ].join("\n")}
          onCancel={() => setPendingAnchorSave(null)}
          onConfirm={() => void confirmAnchorChanges()}
          title={messages.profileTimeRecalcTitle}
        />
      ) : null}
    </section>
  );
}
