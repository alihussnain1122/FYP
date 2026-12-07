"use client";

import { useState } from "react";
import { InstallCard } from "@/components/pwa/install-card";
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
import type { UserProfileSettings } from "@/lib/storage/repositories";
import { formatNumerals } from "@/lib/locale/digits";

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

  async function saveSettings() {
    setError(null);
    setSaved(false);
    try {
      await saveProfileSettings(currentSettings);
      setSaved(true);
    } catch {
      setError(messages.profileSaveError);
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
      <Card className="profile-settings">
        <h2>{messages.alarmPreferencesTitle}</h2>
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
        <Button onClick={() => void saveSettings()}>
          {messages.profileSaveSettings}
        </Button>
      </Card>
      <InstallCard />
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
    </section>
  );
}
