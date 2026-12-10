"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Card, PageHeader, StatusBanner } from "@/components/ui";
import { useI18n } from "@/lib/i18n/provider";
import type {
  PrescriptionAggregate,
  SafetyWarningRecord,
} from "@/lib/storage/health-records";
import { HealthRepository } from "@/lib/storage/health-repository";
import type { SafetyResult, SafetyWarning } from "@/server/extraction/types";
import {
  createSpeechService,
  getBrowserSpeechEnvironment,
} from "@/services/speech";

function isSafetyWarning(value: unknown): value is SafetyWarning {
  if (typeof value !== "object" || value === null) return false;
  const warning = value as Record<string, unknown>;
  return (
    (warning.warning_type === "duplicate_ingredient" ||
      warning.warning_type === "interaction" ||
      warning.warning_type === "implausible_dose" ||
      warning.warning_type === "unreadable_field") &&
    (warning.severity === "low" ||
      warning.severity === "medium" ||
      warning.severity === "high") &&
    typeof warning.message_ur === "string" &&
    typeof warning.message_en === "string" &&
    typeof warning.user_acknowledged === "boolean"
  );
}

function isSafetyResult(value: unknown): value is SafetyResult {
  if (typeof value !== "object" || value === null) return false;
  const result = value as Record<string, unknown>;
  return (
    (result.status === "checked" || result.status === "not_checked") &&
    Array.isArray(result.warnings) &&
    result.warnings.every(isSafetyWarning)
  );
}

export function SafetyCheckClient({
  prescriptionId,
}: {
  prescriptionId: string;
}) {
  const { locale, messages } = useI18n();
  const repository = useMemo(() => new HealthRepository(), []);
  const [aggregate, setAggregate] = useState<PrescriptionAggregate | null>(
    null,
  );
  const [status, setStatus] = useState<"checked" | "not_checked">(
    "not_checked",
  );
  const [warnings, setWarnings] = useState<SafetyWarningRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.resolve()
      .then(() =>
        prescriptionId
          ? repository.getPrescription(prescriptionId)
          : Promise.resolve(null),
      )
      .then((record) => {
        if (!active) return;
        if (!record || record.prescription.status !== "draft") {
          setError(messages.safetyPrescriptionUnavailable);
          return;
        }
        setAggregate(record);
        setStatus(record.prescription.safety_status);
        setWarnings(record.warnings);
      })
      .catch(() => {
        if (active) setError(messages.safetyLoadError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    messages.safetyLoadError,
    messages.safetyPrescriptionUnavailable,
    prescriptionId,
    repository,
  ]);

  const runCheck = useCallback(async () => {
    if (!aggregate || checking) return;
    setChecking(true);
    setError(null);
    try {
      const response = await fetch("/api/safety", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          medicines: aggregate.items.map((item) => ({
            brand_name: item.medicine_name,
            salt: item.salt,
            strength: item.strength,
            quantity: item.quantity,
            frequency: item.frequency,
            food_timing: item.food_timing,
            duration_days: item.duration_days,
            confidence: item.confidence,
            field_confidence: item.field_confidence,
          })),
        }),
      });
      if (!response.ok) throw new Error("safety-unavailable");
      const body: unknown = await response.json();
      if (!isSafetyResult(body)) throw new Error("safety-response-invalid");
      const nextWarnings: SafetyWarningRecord[] = body.warnings.map(
        (warning) => ({
          ...warning,
          warning_id: crypto.randomUUID(),
          prescription_id: prescriptionId,
        }),
      );
      await repository.updateDraftReview(
        prescriptionId,
        aggregate.items,
        body.status,
        nextWarnings,
      );
      setAggregate((current) =>
        current
          ? {
              ...current,
              prescription: {
                ...current.prescription,
                safety_status: body.status,
                safety_notice_acknowledged: false,
                safety_notice_spoken: false,
              },
              warnings: nextWarnings,
            }
          : current,
      );
      setStatus(body.status);
      setWarnings(nextWarnings);
      const spokenStatus =
        body.status === "not_checked"
          ? messages.safetyNotChecked
          : messages.safetyCheckCompleteSpoken;
      try {
        await createSpeechService(getBrowserSpeechEnvironment()).speak(
          spokenStatus,
          locale,
        );
      } catch {
        setError(messages.speechOutputError);
      }
    } catch {
      setError(messages.safetyRunError);
    } finally {
      setChecking(false);
    }
  }, [
    aggregate,
    checking,
    locale,
    messages.safetyCheckCompleteSpoken,
    messages.safetyNotChecked,
    messages.safetyRunError,
    messages.speechOutputError,
    prescriptionId,
    repository,
  ]);

  const speakStatus = useCallback(async () => {
    setSpeaking(true);
    setError(null);
    try {
      await createSpeechService(getBrowserSpeechEnvironment()).speak(
        status === "not_checked"
          ? messages.safetyNotChecked
          : messages.safetyCheckCompleteSpoken,
        locale,
      );
    } catch {
      setError(messages.speechOutputError);
    } finally {
      setSpeaking(false);
    }
  }, [
    locale,
    messages.safetyCheckCompleteSpoken,
    messages.safetyNotChecked,
    messages.speechOutputError,
    status,
  ]);

  const backHref = prescriptionId
    ? `/review/${encodeURIComponent(prescriptionId)}`
    : "/scan";

  return (
    <section aria-labelledby="safety-title" className="safety-page">
      <PageHeader
        backHref={backHref}
        backLabel={messages.safetyGoBack}
        title={messages.reviewSafetyStageTitle}
        titleId="safety-title"
      />
      {error ? (
        <div aria-live="assertive" role="alert">
          <StatusBanner tone="danger">{error}</StatusBanner>
        </div>
      ) : null}
      {loading ? (
        <div aria-live="polite" role="status">
          <StatusBanner speakable tone="information">
            {messages.safetyLoading}
          </StatusBanner>
        </div>
      ) : null}
      {aggregate ? (
        <>
          <Card className="safety-status-card">
            <h2>{messages.safetyStatusTitle}</h2>
            <p>
              {status === "checked"
                ? messages.reviewSafetyChecked
                : messages.safetyNotChecked}
            </p>
            <p>{messages.reviewSafetyStageDescription}</p>
          </Card>
          <Card className="safety-check-items">
            <h2>{messages.reviewSafetyChecksTitle}</h2>
            <ul>
              {[
                messages.reviewSafetyPrescriptionInfo,
                messages.reviewSafetyDoseTiming,
                messages.reviewSafetyPossibleIssues,
              ].map((label) => (
                <li key={label}>
                  <span>{label}</span>
                  <strong>
                    {status === "checked"
                      ? messages.reviewSafetyCheckComplete
                      : messages.reviewSafetyCheckNeeded}
                  </strong>
                </li>
              ))}
            </ul>
          </Card>
          {warnings.map((warning) => (
            <Card className="review-warning" key={warning.warning_id}>
              <h2>{messages.reviewSafetyWarning}</h2>
              <p lang="ur" dir="auto">
                {warning.message_ur}
              </p>
              <p>{warning.message_en}</p>
              <strong>
                {
                  messages[
                    warning.severity === "high"
                      ? "statusDanger"
                      : "statusCaution"
                  ]
                }
              </strong>
            </Card>
          ))}
          <Card className="safety-disclaimer">
            <p>{messages.profileDisclaimer}</p>
          </Card>
          <Button
            disabled={speaking}
            onClick={() => void speakStatus()}
            variant="secondary"
          >
            {speaking ? messages.speaking : messages.safetyListen}
          </Button>
          <Button
            disabled={checking || loading}
            onClick={() => void runCheck()}
          >
            {checking ? messages.processing : messages.safetyRunAgain}
          </Button>
        </>
      ) : null}
    </section>
  );
}
