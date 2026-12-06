"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pictogram } from "@/components/pictograms/sprite";
import { Button, StatusBanner } from "@/components/ui";
import { useI18n } from "@/lib/i18n/provider";
import {
  AlarmRepository,
  type AlarmWithItem,
} from "@/lib/alarms/alarm-repository";
import { HealthRepository } from "@/lib/storage/health-repository";
import type { PrescriptionRecord } from "@/lib/storage/health-records";
import {
  createSpeechService,
  getBrowserSpeechEnvironment,
} from "@/services/speech";

interface RingDetails {
  alarm: AlarmWithItem;
  prescription: PrescriptionRecord | null;
}

async function playChime(): Promise<boolean> {
  const AudioContextConstructor = window.AudioContext;
  if (!AudioContextConstructor) return false;
  let context: AudioContext | null = null;
  try {
    context = new AudioContextConstructor();
    if (context.state === "suspended") await context.resume();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 660;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, context.currentTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.45);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.5);
    await new Promise<void>((resolve) => {
      oscillator.onended = () => resolve();
    });
    return true;
  } catch {
    return false;
  } finally {
    if (context) await context.close().catch(() => undefined);
  }
}

export function AlarmRingExperience({
  alarmId,
  onFinished,
  overlay = false,
}: {
  alarmId: string;
  onFinished?: () => void;
  overlay?: boolean;
}) {
  const router = useRouter();
  const { messages } = useI18n();
  const [details, setDetails] = useState<RingDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const takenButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    const alarms = new AlarmRepository();
    const prescriptions = new HealthRepository();
    void alarms
      .reconcileDue(Date.now())
      .then(async () => {
        const alarm = await alarms.getWithItem(alarmId);
        const prescription = alarm
          ? await prescriptions.getPrescription(alarm.alarm.prescription_id)
          : null;
        if (!active) return;
        if (
          !alarm ||
          !alarm.alarm.is_active ||
          !alarm.alarm.last_triggered_at ||
          alarm.alarm.next_fire_reason !== "response_timeout"
        ) {
          setError(messages.alarmNotRinging);
          return;
        }
        setDetails({ alarm, prescription: prescription?.prescription ?? null });
        if (alarm.alarm.box_image_blob) {
          setPhotoUrl(
            URL.createObjectURL(
              new Blob([alarm.alarm.box_image_blob], { type: "image/jpeg" }),
            ),
          );
        }
      })
      .catch(() => {
        if (active) setError(messages.alarmCreateError);
      });
    return () => {
      active = false;
    };
  }, [alarmId, messages.alarmCreateError, messages.alarmNotRinging]);

  useEffect(
    () => () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    },
    [photoUrl],
  );

  useEffect(() => {
    let sentinel: WakeLockSentinel | null = null;
    let active = true;
    if (
      navigator.wakeLock &&
      typeof navigator.wakeLock.request === "function"
    ) {
      void navigator.wakeLock
        .request("screen")
        .then((lock) => {
          if (active) sentinel = lock;
          else void lock.release();
        })
        .catch(() => {
          if (active) setAudioNotice(messages.alarmWakeLockUnavailable);
        });
    }
    return () => {
      active = false;
      if (sentinel) void sentinel.release();
    };
  }, [messages.alarmWakeLockUnavailable]);

  const speakReminder = useCallback(async () => {
    if (!details) return;
    const text = `${messages.alarmRepeatNotice}، ${details.alarm.alarm.voice_text_ur}`;
    try {
      await createSpeechService(getBrowserSpeechEnvironment()).speak(
        text,
        "ur",
      );
      setAudioNotice(null);
    } catch {
      try {
        const response = await fetch("/api/translit", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text }),
        });
        if (!response.ok) throw new Error("transliteration-unavailable");
        const payload: unknown = await response.json();
        if (
          typeof payload !== "object" ||
          payload === null ||
          !("romanUrdu" in payload) ||
          typeof payload.romanUrdu !== "string"
        ) {
          throw new Error("transliteration-invalid");
        }
        await createSpeechService(getBrowserSpeechEnvironment()).speak(
          payload.romanUrdu,
          "en",
        );
        setAudioNotice(null);
      } catch {
        const chimePlayed = await playChime();
        setAudioNotice(
          chimePlayed
            ? messages.alarmSpeakError
            : messages.alarmAudioUnavailable,
        );
      }
    }
  }, [
    details,
    messages.alarmAudioUnavailable,
    messages.alarmRepeatNotice,
    messages.alarmSpeakError,
  ]);

  useEffect(() => {
    if (!details) return;
    const timer = window.setTimeout(() => {
      void speakReminder();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [details, speakReminder]);

  useEffect(() => {
    if (details) takenButtonRef.current?.focus({ preventScroll: true });
  }, [details]);

  const respond = useCallback(
    async (action: "taken" | "snoozed") => {
      if (busy) return;
      setBusy(true);
      setError(null);
      try {
        await new AlarmRepository().recordAction(alarmId, action, Date.now());
        if (onFinished) onFinished();
        else router.replace("/alarms");
      } catch {
        setError(messages.alarmActionError);
      } finally {
        setBusy(false);
      }
    },
    [alarmId, busy, messages.alarmActionError, onFinished, router],
  );

  const ringContent = details ? (
    <>
      <h1 id="alarm-ring-title">{messages.alarmRingTitle}</h1>
      {details.prescription?.safety_status === "not_checked" ? (
        <StatusBanner tone="caution">
          {messages.alarmSafetyNotChecked}
        </StatusBanner>
      ) : null}
      <div className="alarm-ring__medicine">
        {photoUrl ? (
          <Image
            alt={messages.alarmBoxPhoto}
            className="alarm-ring__photo"
            height={240}
            src={photoUrl}
            unoptimized
            width={240}
          />
        ) : (
          <Pictogram
            label={messages.defaultMedicine}
            className="alarm-ring__default"
            name="icon-prescription"
          />
        )}
        {details.alarm.alarm.box_image_blob ? (
          <p>{messages.alarmPhotoNotVerified}</p>
        ) : null}
      </div>
      <h2>{details.alarm.item.medicine_name ?? messages.defaultMedicine}</h2>
      <p className="alarm-ring__dose">{details.alarm.item.quantity}</p>
      <p className="alarm-ring__frequency">{details.alarm.item.frequency}</p>
      {audioNotice ? (
        <StatusBanner tone="caution">{audioNotice}</StatusBanner>
      ) : null}
      <Button
        onClick={() =>
          void playChime().then((played) => {
            setAudioNotice(played ? null : messages.alarmAudioUnavailable);
          })
        }
        variant="secondary"
      >
        {messages.alarmChimeOnly}
      </Button>
      <div className="alarm-ring__actions">
        <Button
          disabled={busy}
          onClick={() => void respond("taken")}
          buttonRef={takenButtonRef}
        >
          {messages.alarmTaken}
        </Button>
        <Button
          disabled={busy}
          onClick={() => void respond("snoozed")}
          variant="secondary"
        >
          {messages.alarmSnooze}
        </Button>
      </div>
    </>
  ) : null;

  if (overlay) {
    return (
      <div className="alarm-ring-overlay">
        <div
          aria-labelledby="alarm-ring-title"
          className="alarm-ring alarm-ring--overlay"
          role="dialog"
          aria-modal="true"
          dir="rtl"
        >
          {error ? <StatusBanner tone="danger">{error}</StatusBanner> : null}
          {ringContent}
          {!details && !error ? <p>{messages.processing}</p> : null}
        </div>
      </div>
    );
  }

  return (
    <section
      aria-labelledby="alarm-ring-title"
      className="alarm-ring"
      dir="rtl"
    >
      {error ? <StatusBanner tone="danger">{error}</StatusBanner> : null}
      {ringContent}
      {!details && !error ? <p>{messages.processing}</p> : null}
    </section>
  );
}
