"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Button, Card, PageHeader, StatusBanner } from "@/components/ui";
import { AlarmRepository } from "@/lib/alarms/alarm-repository";
import { preprocessCapture } from "@/lib/capture/preprocess";
import { useI18n } from "@/lib/i18n/provider";
import { SpokenMessage } from "@/components/ui/spoken-message";
import type {
  MedicineBoxRecord,
  PrescriptionAggregate,
} from "@/lib/storage/health-records";
import { HealthRepository } from "@/lib/storage/health-repository";
import { VerificationRepository } from "@/lib/storage/verification-repository";
import type { BoxVerificationResult } from "@/server/verify/verify-box";
import type { Messages } from "@/lib/i18n/catalog";
import { isRecord } from "@/server/extraction/types";

interface VerifyApiResult extends BoxVerificationResult {
  box_id: string;
}

function isVerifyApiResult(value: unknown): value is VerifyApiResult {
  if (!isRecord(value)) return false;
  const record = value;
  return (
    typeof record.box_id === "string" &&
    [
      "match",
      "strength_mismatch",
      "not_in_prescription",
      "unreadable",
    ].includes(String(record.match_status)) &&
    ["valid", "expiring_soon", "expired", "unreadable"].includes(
      String(record.expiry_status),
    ) &&
    (record.matched_item_id === null ||
      typeof record.matched_item_id === "string") &&
    (record.brand_name === null || typeof record.brand_name === "string") &&
    (record.strength === null || typeof record.strength === "string") &&
    (record.expiry_date === null || typeof record.expiry_date === "string")
  );
}

function matchMessageFor(
  result: BoxVerificationResult,
  messages: Messages,
): string {
  if (result.match_status === "match") return messages.verifyMatch;
  if (result.match_status === "strength_mismatch") {
    return messages.verifyStrengthMismatch;
  }
  if (result.match_status === "not_in_prescription") {
    return messages.verifyNotInPrescription;
  }
  return messages.verifyUnreadable;
}

function expiryMessageFor(
  result: BoxVerificationResult,
  messages: Messages,
): string {
  if (result.expiry_status === "valid") return messages.verifyExpiryValid;
  if (result.expiry_status === "expiring_soon") {
    return messages.verifyExpirySoon;
  }
  if (result.expiry_status === "expired") {
    return messages.verifyExpiryExpired;
  }
  return messages.verifyExpiryUnreadable;
}

export default function VerifyPage() {
  const { messages, profile } = useI18n();
  const healthRepository = useMemo(() => new HealthRepository(), []);
  const verificationRepository = useMemo(
    () => new VerificationRepository(),
    [],
  );
  const alarmRepository = useMemo(() => new AlarmRepository(), []);
  const [prescriptions, setPrescriptions] = useState<PrescriptionAggregate[]>(
    [],
  );
  const [prescriptionId, setPrescriptionId] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [result, setResult] = useState<VerifyApiResult | null>(null);
  const [history, setHistory] = useState<MedicineBoxRecord[]>([]);
  const [matchedAlarms, setMatchedAlarms] = useState<
    Array<{ alarm_id: string; alarm_time: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const selectedPrescription = prescriptions.find(
    (record) => record.prescription.prescription_id === prescriptionId,
  );

  useEffect(() => {
    let active = true;
    void Promise.all([
      healthRepository.listConfirmed(),
      verificationRepository.list(),
    ])
      .then(([records, savedHistory]) => {
        if (!active) return;
        setPrescriptions(records);
        setPrescriptionId(records[0]?.prescription.prescription_id ?? "");
        setHistory(savedHistory);
      })
      .catch(() => {
        if (active) {
          setError(messages.verifyError);
          setLoadFailed(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [healthRepository, messages.verifyError, verificationRepository]);

  useEffect(
    () => () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    },
    [imagePreview],
  );

  function chooseImage(file: File | null) {
    setImageFile(file);
    setImagePreview(file ? URL.createObjectURL(file) : null);
    setResult(null);
    setMatchedAlarms([]);
    setError(null);
    setNotice(null);
  }

  async function verifyBox() {
    if (busy) return;
    setError(null);
    setNotice(null);
    setResult(null);
    if (!selectedPrescription) {
      setError(messages.verifyNoPrescription);
      return;
    }
    if (!imageFile) {
      setError(messages.verifyImageRequired);
      return;
    }

    setBusy(true);
    try {
      const processed = await preprocessCapture(imageFile);
      try {
        const form = new FormData();
        form.append("image", processed.blob, "medicine-box.jpg");
        form.append(
          "medicines",
          JSON.stringify(
            selectedPrescription.items
              .filter((item): item is typeof item & { medicine_name: string } =>
                Boolean(item.medicine_name),
              )
              .map((item) => ({
                item_id: item.item_id,
                brand_name: item.medicine_name,
                strength: item.strength,
              })),
          ),
        );
        const response = await fetch("/api/verify", {
          method: "POST",
          body: form,
        });
        if (!response.ok) throw new Error("verify-request-failed");
        const payload: unknown = await response.json();
        if (!isVerifyApiResult(payload)) {
          throw new Error("verify-response-invalid");
        }

        const matchedItem = selectedPrescription.items.find(
          (item) => item.item_id === payload.matched_item_id,
        );
        const record: MedicineBoxRecord = {
          box_id: payload.box_id,
          prescription_id: selectedPrescription.prescription.prescription_id,
          item_id: matchedItem?.item_id ?? null,
          brand_name: payload.brand_name,
          strength: payload.strength,
          expiry_date: payload.expiry_date,
          match_status: payload.match_status,
          expiry_status: payload.expiry_status,
          image_blob: await processed.blob.arrayBuffer(),
          checked_at: new Date().toISOString(),
        };
        await verificationRepository.save(record);
        setResult(payload);
        setHistory(await verificationRepository.list());
        setNotice(messages.verifyHistorySaved);
        const announcement = `${matchMessageFor(payload, messages)}. ${expiryMessageFor(payload, messages)}`;
        try {
          const { speakUrduWithRomanFallback } =
            await import("@/services/speech/urdu-speech");
          const spoken = await speakUrduWithRomanFallback(
            announcement,
            profile?.voice_speed,
          );
          if (spoken === "unavailable") setNotice(messages.speechOutputError);
        } catch {
          setNotice(messages.speechOutputError);
        }
        if (matchedItem && payload.match_status === "match") {
          const alarms = await alarmRepository.listWithItems();
          setMatchedAlarms(
            alarms
              .filter((alarm) => alarm.item.item_id === matchedItem.item_id)
              .map(({ alarm }) => ({
                alarm_id: alarm.alarm_id,
                alarm_time: alarm.alarm_time,
              })),
          );
        }
      } finally {
        URL.revokeObjectURL(processed.previewUrl);
      }
    } catch {
      setError(messages.verifyError);
    } finally {
      setBusy(false);
    }
  }

  async function attachToAlarm(alarmId: string, boxId: string) {
    setError(null);
    try {
      await alarmRepository.attachVerifiedBox(alarmId, boxId);
      setNotice(messages.verifyAttached);
      setMatchedAlarms((current) =>
        current.filter((alarm) => alarm.alarm_id !== alarmId),
      );
    } catch {
      setError(messages.verifyAttachError);
    }
  }

  const matchMessage = result ? matchMessageFor(result, messages) : null;
  const expiryMessage = result ? expiryMessageFor(result, messages) : null;

  return (
    <section aria-labelledby="verify-title" className="verify-page">
      <PageHeader title={messages.verifyTitle} titleId="verify-title" />
      <p className="page-description">{messages.verifyInstructions}</p>
      {error && !loadFailed ? (
        <StatusBanner tone="danger">{error}</StatusBanner>
      ) : null}
      {notice ? <StatusBanner tone="information">{notice}</StatusBanner> : null}
      {loading ? (
        <div aria-live="polite">
          <p>{messages.loading}</p>
          <SpokenMessage message={messages.loading} />
        </div>
      ) : loadFailed ? (
        <Card>
          <StatusBanner tone="danger">
            {error ?? messages.verifyError}
          </StatusBanner>
          <Link className="button button--secondary" href="/prescriptions">
            {messages.prescriptionBack}
          </Link>
        </Card>
      ) : prescriptions.length === 0 ? (
        <StatusBanner speakable tone="caution">
          {messages.verifyNoPrescription}
        </StatusBanner>
      ) : (
        <Card className="verify-form">
          <label className="field" htmlFor="verify-prescription">
            <span className="field__label">{messages.pagePrescriptions}</span>
            <select
              className="field__control"
              id="verify-prescription"
              onChange={(event) => {
                setPrescriptionId(event.currentTarget.value);
                setResult(null);
                setMatchedAlarms([]);
              }}
              value={prescriptionId}
            >
              {prescriptions.map(({ prescription, items }) => (
                <option
                  key={prescription.prescription_id}
                  value={prescription.prescription_id}
                >
                  {items
                    .map((item) => item.medicine_name)
                    .filter(Boolean)
                    .join(", ")}
                </option>
              ))}
            </select>
          </label>
          <label className="field" htmlFor="verify-image">
            <span className="field__label">{messages.verifyChooseImage}</span>
            <input
              accept="image/*"
              capture="environment"
              id="verify-image"
              onChange={(event) =>
                chooseImage(event.currentTarget.files?.[0] ?? null)
              }
              type="file"
            />
          </label>
          {imagePreview ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- This is a local object URL, so Next Image optimization does not apply. */}
              <img
                alt={messages.verifyChooseImage}
                className="verify-result__image"
                src={imagePreview}
              />
            </>
          ) : null}
          <Button disabled={busy} onClick={() => void verifyBox()}>
            {busy ? messages.processing : messages.verifyAction}
          </Button>
        </Card>
      )}
      {result ? (
        <Card className="verify-result">
          <StatusBanner
            tone={result.match_status === "match" ? "information" : "caution"}
          >
            {matchMessage}
          </StatusBanner>
          <StatusBanner
            tone={
              result.expiry_status === "expired" ||
              result.expiry_status === "expiring_soon"
                ? result.expiry_status === "expired"
                  ? "danger"
                  : "caution"
                : "information"
            }
          >
            {expiryMessage}
          </StatusBanner>
          {matchedAlarms.map((alarm) => (
            <Button
              key={alarm.alarm_id}
              onClick={() => void attachToAlarm(alarm.alarm_id, result.box_id)}
              variant="secondary"
            >
              {messages.verifyAttachAction} ({alarm.alarm_time})
            </Button>
          ))}
        </Card>
      ) : null}
      {history.length > 0 ? (
        <section aria-labelledby="verify-history-title">
          <h2 id="verify-history-title">{messages.verifyHistoryTitle}</h2>
          <div className="verify-history">
            {history.map((entry) => (
              <Card className="verify-result" key={entry.box_id}>
                <p>{entry.brand_name ?? messages.verifyUnreadable}</p>
                <p>{entry.strength ?? ""}</p>
                <p>{entry.expiry_date ?? messages.verifyExpiryUnreadable}</p>
                <p>
                  {entry.match_status === "match"
                    ? messages.verifyMatch
                    : entry.match_status === "strength_mismatch"
                      ? messages.verifyStrengthMismatch
                      : entry.match_status === "not_in_prescription"
                        ? messages.verifyNotInPrescription
                        : messages.verifyUnreadable}
                </p>
                <p>
                  {entry.expiry_status === "valid"
                    ? messages.verifyExpiryValid
                    : entry.expiry_status === "expiring_soon"
                      ? messages.verifyExpirySoon
                      : entry.expiry_status === "expired"
                        ? messages.verifyExpiryExpired
                        : messages.verifyExpiryUnreadable}
                </p>
              </Card>
            ))}
          </div>
        </section>
      ) : null}
    </section>
  );
}
