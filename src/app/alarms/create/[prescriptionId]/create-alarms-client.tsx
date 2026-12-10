"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pictogram } from "@/components/pictograms/sprite";
import { SpokenMessage } from "@/components/ui/spoken-message";
import {
  Button,
  Card,
  PageHeader,
  StatusBanner,
  Toggle,
} from "@/components/ui";
import { preprocessCapture } from "@/lib/capture/preprocess";
import {
  DEFAULT_MEAL_OFFSET_MINUTES,
  getDoseTime,
  MEAL_OFFSETS_PENDING_REVIEW,
  parseFrequency,
  type DailyTimePreferences,
  type DoseSlot,
} from "@/lib/alarms/frequency";
import type { Messages } from "@/lib/i18n/catalog";
import { useI18n } from "@/lib/i18n/provider";
import type {
  PrescriptionAggregate,
  PrescriptionItemRecord,
} from "@/lib/storage/health-records";
import { HealthRepository } from "@/lib/storage/health-repository";
import { ProfileRepository } from "@/lib/storage/repositories";
import { createAlarmsFromConfirmedSchedule } from "@/lib/review/confirm-schedule";
import { getBrowserSpeechEnvironment } from "@/services/speech";
import { speakLocalizedText } from "@/services/speech/urdu-speech";

interface ItemPlan {
  times: string[];
  doseSlots: Array<DoseSlot | null>;
  boxImage: ArrayBuffer | null;
  previewUrl: string | null;
  generated: boolean;
  enabled: boolean;
}

const emptyPreferences: DailyTimePreferences = {
  wake_time: "",
  breakfast_time: "",
  lunch_time: "",
  dinner_time: "",
  sleep_time: "",
};

const preferenceFields: Array<{
  key: keyof DailyTimePreferences;
  message: keyof Messages;
}> = [
  { key: "wake_time", message: "alarmWakeTime" },
  { key: "breakfast_time", message: "alarmBreakfastTime" },
  { key: "lunch_time", message: "alarmLunchTime" },
  { key: "dinner_time", message: "alarmDinnerTime" },
  { key: "sleep_time", message: "alarmSleepTime" },
];

const doseSlotMessages: Record<DoseSlot, keyof Messages> = {
  morning: "alarmSlotMorning",
  noon: "alarmSlotNoon",
  evening: "alarmSlotEvening",
  night: "alarmSlotNight",
};

export function CreateAlarmsClient({
  prescriptionId,
}: {
  prescriptionId: string;
}) {
  const router = useRouter();
  const { locale, messages } = useI18n();
  const healthRepository = useMemo(() => new HealthRepository(), []);
  const [aggregate, setAggregate] = useState<PrescriptionAggregate | null>(
    null,
  );
  const [preferences, setPreferences] =
    useState<DailyTimePreferences>(emptyPreferences);
  const [hasSavedProfileTimes, setHasSavedProfileTimes] = useState(false);
  const [plans, setPlans] = useState<Record<string, ItemPlan>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const previewUrls = useRef(new Set<string>());

  useEffect(() => {
    let active = true;
    const currentPreviewUrls = previewUrls.current;
    const profiles = new ProfileRepository(window.indexedDB);
    void Promise.all([
      healthRepository.getPrescription(prescriptionId),
      profiles.getOrCreate(),
    ])
      .then(([record, profile]) => {
        if (!active) return;
        if (!record || record.prescription.status !== "confirmed") {
          setError(messages.alarmNoConfirmedSchedules);
          setLoading(false);
          return;
        }
        setAggregate(record);
        setPreferences({
          wake_time: profile.wake_time ?? "",
          breakfast_time: profile.breakfast_time ?? "",
          lunch_time: profile.lunch_time ?? "",
          dinner_time: profile.dinner_time ?? "",
          sleep_time: profile.sleep_time ?? "",
        });
        setHasSavedProfileTimes(
          preferenceFields.every(({ key }) =>
            /^\d{2}:\d{2}$/.test(profile[key] ?? ""),
          ),
        );
        setPlans(
          Object.fromEntries(
            record.items.map((item) => [
              item.item_id,
              {
                times: [],
                doseSlots: [],
                boxImage: item.box_image_blob,
                previewUrl: null,
                generated: false,
                enabled: true,
              } satisfies ItemPlan,
            ]),
          ),
        );
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError(messages.reviewStorageError);
        setLoading(false);
      });
    return () => {
      active = false;
      for (const url of currentPreviewUrls) URL.revokeObjectURL(url);
      currentPreviewUrls.clear();
    };
  }, [
    healthRepository,
    messages.alarmNoConfirmedSchedules,
    messages.reviewStorageError,
    prescriptionId,
  ]);

  const updatePreference = useCallback(
    (field: keyof DailyTimePreferences, value: string) => {
      setPreferences((current) => ({ ...current, [field]: value }));
    },
    [],
  );

  const generateTimes = useCallback(
    (item: PrescriptionItemRecord) => {
      const slots = parseFrequency(item.frequency);
      const times = slots
        ? slots.map((slot) => getDoseTime(slot, item.food_timing, preferences))
        : [null];
      setPlans((current) => ({
        ...current,
        [item.item_id]: {
          ...current[item.item_id],
          times: times.map((time) => time ?? ""),
          doseSlots: slots
            ? [...slots]
            : Array.from({ length: times.length }, () => null),
          generated: true,
        },
      }));
    },
    [preferences],
  );

  const updateTime = useCallback(
    (itemId: string, index: number, value: string) => {
      setPlans((current) => {
        const plan = current[itemId];
        if (!plan) return current;
        const times = [...plan.times];
        times[index] = value;
        const doseSlots = [...plan.doseSlots];
        if (index >= doseSlots.length) doseSlots[index] = null;
        return { ...current, [itemId]: { ...plan, times, doseSlots } };
      });
    },
    [],
  );

  const addTime = useCallback((itemId: string) => {
    setPlans((current) => {
      const plan = current[itemId];
      if (!plan) return current;
      return {
        ...current,
        [itemId]: {
          ...plan,
          times: [...plan.times, ""],
          doseSlots: [...plan.doseSlots, null],
        },
      };
    });
  }, []);

  const setItemEnabled = useCallback((itemId: string, enabled: boolean) => {
    setPlans((current) => ({
      ...current,
      [itemId]: { ...current[itemId], enabled },
    }));
  }, []);

  const selectBoxPhoto = useCallback(
    async (itemId: string, file: File | undefined) => {
      if (!file) return;
      setError(null);
      try {
        const processed = await preprocessCapture(file);
        const previewUrl = processed.previewUrl;
        previewUrls.current.add(previewUrl);
        const boxImage = await processed.blob.arrayBuffer();
        setPlans((current) => {
          const previous = current[itemId]?.previewUrl;
          if (previous) {
            URL.revokeObjectURL(previous);
            previewUrls.current.delete(previous);
          }
          return {
            ...current,
            [itemId]: {
              ...current[itemId],
              boxImage,
              previewUrl,
            },
          };
        });
      } catch {
        setError(messages.captureCouldNotProcess);
      }
    },
    [messages.captureCouldNotProcess],
  );

  const removeBoxPhoto = useCallback((itemId: string) => {
    setPlans((current) => {
      const plan = current[itemId];
      if (!plan) return current;
      if (plan.previewUrl) {
        URL.revokeObjectURL(plan.previewUrl);
        previewUrls.current.delete(plan.previewUrl);
      }
      return {
        ...current,
        [itemId]: { ...plan, boxImage: null, previewUrl: null },
      };
    });
  }, []);

  const save = useCallback(async () => {
    if (!aggregate || saving) return;
    setError(null);
    const requiredTimesPresent = preferenceFields.every(({ key }) =>
      /^\d{2}:\d{2}$/.test(preferences[key]),
    );
    const enabledItems = aggregate.items.filter(
      (item) => plans[item.item_id]?.enabled,
    );
    const plansReady =
      enabledItems.length > 0 &&
      enabledItems.every((item) => {
        const times = plans[item.item_id]?.times ?? [];
        return (
          times.length > 0 &&
          times.every((time) => /^\d{2}:\d{2}$/.test(time)) &&
          item.duration_days !== null
        );
      });
    if (!requiredTimesPresent) {
      setError(messages.alarmRequiredPreferences);
      return;
    }
    if (!plansReady) {
      setError(messages.alarmRequiredTime);
      return;
    }

    setSaving(true);
    try {
      const profileRepository = new ProfileRepository(window.indexedDB);
      const profile = await profileRepository.getOrCreate();
      await profileRepository.put({ ...profile, ...preferences });
      await createAlarmsFromConfirmedSchedule({
        prescriptionId,
        plans: enabledItems.map((item) => ({
          itemId: item.item_id,
          times: plans[item.item_id].times,
          doseSlots: plans[item.item_id].doseSlots,
          boxImage: plans[item.item_id].boxImage,
        })),
        now: Date.now(),
        healthRepository,
      });
      setCreated(true);
      try {
        await speakLocalizedText(
          messages.alarmCreated,
          locale,
          undefined,
          undefined,
          getBrowserSpeechEnvironment(),
        );
      } catch {
        setError(messages.speechOutputError);
      }
      router.push("/alarms");
    } catch {
      setError(messages.alarmCreateError);
    } finally {
      setSaving(false);
    }
  }, [
    aggregate,
    healthRepository,
    locale,
    messages.alarmCreateError,
    messages.alarmCreated,
    messages.alarmRequiredPreferences,
    messages.alarmRequiredTime,
    messages.speechOutputError,
    plans,
    preferences,
    prescriptionId,
    router,
    saving,
  ]);

  if (loading) {
    return (
      <section aria-labelledby="create-alarms-title">
        <PageHeader
          title={messages.alarmCreateTitle}
          titleId="create-alarms-title"
        />
        <p aria-live="polite">{messages.loading}</p>
        <SpokenMessage message={messages.loading} />
      </section>
    );
  }

  return (
    <section
      aria-labelledby="create-alarms-title"
      className="create-alarms-page"
    >
      <PageHeader
        backHref="/alarms"
        backLabel={messages.pageAlarms}
        title={messages.alarmCreateTitle}
        titleId="create-alarms-title"
      />
      {error ? (
        <StatusBanner speakable tone="caution">
          {error}
        </StatusBanner>
      ) : null}
      {created ? (
        <StatusBanner tone="information">{messages.alarmCreated}</StatusBanner>
      ) : null}
      {aggregate?.prescription.safety_status === "not_checked" ? (
        <StatusBanner tone="caution">
          {messages.alarmSafetyNotChecked}
        </StatusBanner>
      ) : null}

      <Card className="alarm-schedule-intro">
        <h2>{messages.alarmScheduleIntroTitle}</h2>
        <p>{messages.alarmScheduleIntro}</p>
      </Card>

      {hasSavedProfileTimes ? (
        <StatusBanner tone="information">
          {messages.alarmUsingSavedTimes}
        </StatusBanner>
      ) : (
        <Card>
          <h2>{messages.alarmPreferencesTitle}</h2>
          <div className="alarm-preferences">
            {preferenceFields.map(({ key, message }) => (
              <label className="field" htmlFor={key} key={key}>
                <span className="field__label">{messages[message]}</span>
                <input
                  className="field__control"
                  id={key}
                  onChange={(event) =>
                    updatePreference(key, event.currentTarget.value)
                  }
                  type="time"
                  value={preferences[key]}
                />
              </label>
            ))}
          </div>
        </Card>
      )}

      {MEAL_OFFSETS_PENDING_REVIEW ? (
        <StatusBanner tone="caution">
          {messages.alarmOffsetPending.replace(
            "30",
            String(DEFAULT_MEAL_OFFSET_MINUTES),
          )}
        </StatusBanner>
      ) : null}

      {aggregate?.items.map((item, index) => {
        const plan = plans[item.item_id];
        const knownFrequency = parseFrequency(item.frequency) !== null;
        return (
          <Card className="alarm-plan" key={item.item_id}>
            <h2>{item.medicine_name ?? messages.defaultMedicine}</h2>
            <p>{item.quantity}</p>
            <p>
              {messages.reviewFrequency}:{" "}
              {item.frequency ?? messages.reviewNotSpecified}
            </p>
            <p>
              {messages.reviewFoodTiming}:{" "}
              {item.food_timing
                ? messages[
                    item.food_timing === "before"
                      ? "foodBefore"
                      : item.food_timing === "after"
                        ? "foodAfter"
                        : "foodWith"
                  ]
                : messages.reviewNotSpecified}
            </p>
            <p>
              {messages.alarmDuration}:{" "}
              {item.duration_days ?? messages.reviewNotSpecified}{" "}
              {messages.reviewDays}
            </p>
            {!knownFrequency ? (
              <StatusBanner tone="caution">
                {messages.alarmUnknownFrequency}
              </StatusBanner>
            ) : null}
            <div className="alarm-plan-toggle">
              <Toggle
                checked={plan?.enabled ?? false}
                label={messages.alarmToggleEnabled}
                onChange={(enabled) => setItemEnabled(item.item_id, enabled)}
              />
              <small>{messages.alarmToggleDescription}</small>
            </div>
            <div className="alarm-daily-schedule">
              <h3>{messages.alarmDailySchedule}</h3>
              {plan?.generated ? (
                <p>
                  {messages.alarmScheduleCount.replace(
                    "{count}",
                    String(plan.times.length),
                  )}
                </p>
              ) : null}
            </div>
            <Button
              disabled={saving || !plan?.enabled}
              onClick={() => generateTimes(item)}
              variant="secondary"
            >
              {messages.alarmGenerateTimes}
            </Button>
            {plan?.generated
              ? plan.times.map((time, timeIndex) => (
                  <label
                    className="field"
                    htmlFor={`${item.item_id}-time-${timeIndex}`}
                    key={`${item.item_id}-${timeIndex}`}
                  >
                    <span className="field__label">
                      {plan.doseSlots[timeIndex]
                        ? messages[doseSlotMessages[plan.doseSlots[timeIndex]!]]
                        : messages.alarmTime}
                    </span>
                    <input
                      className="field__control"
                      id={`${item.item_id}-time-${timeIndex}`}
                      onChange={(event) =>
                        updateTime(
                          item.item_id,
                          timeIndex,
                          event.currentTarget.value,
                        )
                      }
                      type="time"
                      value={time}
                    />
                  </label>
                ))
              : null}
            {plan?.generated ? (
              <Button
                disabled={saving}
                onClick={() => addTime(item.item_id)}
                variant="secondary"
              >
                {messages.alarmAddTime}
              </Button>
            ) : null}
            <div className="alarm-box-photo">
              <p>{messages.alarmBoxPhoto}</p>
              {plan?.previewUrl ? (
                <>
                  <Image
                    alt={messages.alarmBoxPhoto}
                    height={160}
                    src={plan.previewUrl}
                    unoptimized
                    width={160}
                  />
                  <Button
                    disabled={saving}
                    onClick={() => removeBoxPhoto(item.item_id)}
                    variant="secondary"
                  >
                    {messages.alarmRemoveBoxPhoto}
                  </Button>
                </>
              ) : (
                <Pictogram
                  label={messages.defaultMedicine}
                  className="alarm-box-photo__default"
                  name="icon-prescription"
                />
              )}
              <label className="field">
                <span className="field__label">
                  {messages.alarmChoosePhoto}
                </span>
                <input
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  onChange={(event) =>
                    void selectBoxPhoto(
                      item.item_id,
                      event.currentTarget.files?.[0],
                    )
                  }
                  type="file"
                />
              </label>
              <p>{messages.alarmPhotoSaved}</p>
            </div>
          </Card>
        );
      })}

      <Button
        disabled={saving || !aggregate || aggregate.items.length === 0}
        onClick={() => void save()}
      >
        {saving ? messages.processing : messages.alarmCreateAction}
      </Button>
    </section>
  );
}
