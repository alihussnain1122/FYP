"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  ConfidenceBadge,
  PageHeader,
  StatusBanner,
} from "@/components/ui";
import { SpokenMessage } from "@/components/ui/spoken-message";
import { useI18n } from "@/lib/i18n/provider";
import type {
  PrescriptionAggregate,
  PrescriptionItemRecord,
  ReviewField,
  SafetyWarningRecord,
} from "@/lib/storage/health-records";
import { HealthRepository } from "@/lib/storage/health-repository";
import type { SafetyResult, SafetyWarning } from "@/server/extraction/types";
import {
  ScheduleValidationError,
  validateScheduleItems,
} from "@/lib/review/medication-schedule";
import { confirmReviewSchedule } from "@/lib/review/confirm-schedule";
import {
  createSpeechService,
  getBrowserSpeechEnvironment,
} from "@/services/speech";
import { speakLocalizedText } from "@/services/speech/urdu-speech";

const fieldLabels: Record<
  ReviewField,
  keyof import("@/lib/i18n/catalog").Messages
> = {
  brand_name: "reviewMedicineName",
  salt: "reviewSalt",
  strength: "reviewStrength",
  quantity: "reviewQuantity",
  frequency: "reviewFrequency",
  food_timing: "reviewFoodTiming",
  duration_days: "reviewDuration",
};
const severityLabels = {
  high: "statusDanger",
  medium: "statusCaution",
  low: "statusCaution",
} as const;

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

function isValue(value: string | null): value is string {
  return value !== null && value !== "";
}

function getFieldValue(
  item: PrescriptionItemRecord,
  field: ReviewField,
): string {
  switch (field) {
    case "brand_name":
      return item.medicine_name ?? "";
    case "salt":
      return item.salt ?? "";
    case "strength":
      return item.strength ?? "";
    case "quantity":
      return item.quantity ?? "";
    case "frequency":
      return item.frequency ?? "";
    case "food_timing":
      return item.food_timing ?? "";
    case "duration_days":
      return item.duration_days?.toString() ?? "";
  }
}

function setFieldValue(
  item: PrescriptionItemRecord,
  field: ReviewField,
  value: string,
): PrescriptionItemRecord {
  const verified = new Set(item.verified_fields);
  if (value.trim()) verified.add(field);
  else verified.delete(field);

  switch (field) {
    case "brand_name":
      return {
        ...item,
        medicine_name: value.trim() || null,
        verified_fields: [...verified],
      };
    case "salt":
      return {
        ...item,
        salt: value.trim() || null,
        verified_fields: [...verified],
      };
    case "strength":
      return {
        ...item,
        strength: value.trim() || null,
        verified_fields: [...verified],
      };
    case "quantity":
      return {
        ...item,
        quantity: value.trim() || null,
        verified_fields: [...verified],
      };
    case "frequency":
      return {
        ...item,
        frequency: value.trim() || null,
        verified_fields: [...verified],
      };
    case "food_timing":
      return {
        ...item,
        food_timing:
          value === "before" || value === "after" || value === "with"
            ? value
            : null,
        verified_fields: [...verified],
      };
    case "duration_days": {
      const duration = value.trim() ? Number(value) : null;
      return {
        ...item,
        duration_days:
          duration !== null && Number.isInteger(duration) ? duration : null,
        verified_fields: [...verified],
      };
    }
  }
}

export function ReviewClient({ prescriptionId }: { prescriptionId: string }) {
  const router = useRouter();
  const { locale, messages } = useI18n();
  const repository = useMemo(() => new HealthRepository(), []);
  const [aggregate, setAggregate] = useState<PrescriptionAggregate | null>(
    null,
  );
  const [items, setItems] = useState<PrescriptionItemRecord[]>([]);
  const [warnings, setWarnings] = useState<SafetyWarningRecord[]>([]);
  const [safetyStatus, setSafetyStatus] = useState<
    "checked" | "not_checked" | "stale"
  >("not_checked");
  const [spokenWarningIds, setSpokenWarningIds] = useState<string[]>([]);
  const [acknowledgedWarningIds, setAcknowledgedWarningIds] = useState<
    string[]
  >([]);
  const [safetyNoticeSpoken, setSafetyNoticeSpoken] = useState(false);
  const [safetyNoticeAcknowledged, setSafetyNoticeAcknowledged] =
    useState(false);
  const [reviewSpoken, setReviewSpoken] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [listeningField, setListeningField] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void repository
      .getPrescription(prescriptionId)
      .then((record) => {
        if (!active) return;
        if (!record || record.prescription.status !== "draft") {
          setError(messages.reviewDraftUnavailable);
          return;
        }
        setAggregate(record);
        setItems(record.items);
        setWarnings(record.warnings);
        setSafetyStatus(record.prescription.safety_status);
        if (record.prescription.image_blob) {
          const blob = new Blob([record.prescription.image_blob], {
            type: "image/jpeg",
          });
          setImageUrl(URL.createObjectURL(blob));
        }
      })
      .catch(() => {
        if (active) setError(messages.reviewStorageError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    messages.reviewDraftUnavailable,
    messages.reviewStorageError,
    prescriptionId,
    repository,
  ]);

  useEffect(
    () => () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    },
    [imageUrl],
  );

  const validationIssues = useMemo(() => validateScheduleItems(items), [items]);

  const updateField = useCallback(
    (itemId: string, field: ReviewField, value: string) => {
      setItems((current) =>
        current.map((item) =>
          item.item_id === itemId ? setFieldValue(item, field, value) : item,
        ),
      );
      setReviewSpoken(false);
      setSpokenWarningIds([]);
      setAcknowledgedWarningIds([]);
      setSafetyNoticeSpoken(false);
      setSafetyNoticeAcknowledged(false);
      setSafetyStatus("stale");
    },
    [],
  );

  const listenToField = useCallback(
    async (itemId: string, field: ReviewField) => {
      const fieldKey = `${itemId}:${field}`;
      setListeningField(fieldKey);
      setError(null);
      try {
        const transcript = await createSpeechService(
          getBrowserSpeechEnvironment(),
        ).listen(locale);
        if (field === "food_timing") {
          const normalized = transcript.trim().toLocaleLowerCase();
          const timing =
            normalized === "before" ||
            normalized === messages.foodBefore.toLocaleLowerCase()
              ? "before"
              : normalized === "after" ||
                  normalized === messages.foodAfter.toLocaleLowerCase()
                ? "after"
                : normalized === "with" ||
                    normalized === messages.foodWith.toLocaleLowerCase()
                  ? "with"
                  : null;
          if (!timing) {
            setError(messages.reviewVoiceFoodTimingError);
            return;
          }
          updateField(itemId, field, timing);
          return;
        }
        updateField(itemId, field, transcript);
      } catch {
        setError(messages.speechInputError);
      } finally {
        setListeningField(null);
      }
    },
    [
      locale,
      messages.foodAfter,
      messages.foodBefore,
      messages.foodWith,
      messages.reviewVoiceFoodTimingError,
      messages.speechInputError,
      updateField,
    ],
  );

  const markFieldReviewed = useCallback(
    (itemId: string, field: ReviewField, checked: boolean) => {
      setItems((current) =>
        current.map((item) => {
          if (item.item_id !== itemId) return item;
          const verified = new Set(item.verified_fields);
          if (checked) verified.add(field);
          else verified.delete(field);
          return { ...item, verified_fields: [...verified] };
        }),
      );
    },
    [],
  );

  const readReviewAloud = useCallback(async () => {
    if (!aggregate || speaking) return;
    setSpeaking(true);
    setError(null);
    try {
      for (const item of items) {
        const parts = [
          item.medicine_name,
          item.quantity,
          item.frequency,
          item.duration_days === null
            ? null
            : `${item.duration_days} ${messages.reviewDays}`,
        ].filter(isValue);
        if (parts.length > 0) {
          await speakLocalizedText(
            parts.join("، "),
            locale,
            undefined,
            undefined,
            getBrowserSpeechEnvironment(),
          );
        }
      }
      for (const warning of warnings) {
        await speakLocalizedText(
          locale === "ur" ? warning.message_ur : warning.message_en,
          locale,
          undefined,
          undefined,
          getBrowserSpeechEnvironment(),
        );
        setSpokenWarningIds((current) =>
          current.includes(warning.warning_id)
            ? current
            : [...current, warning.warning_id],
        );
      }
      if (safetyStatus === "not_checked") {
        await speakLocalizedText(
          messages.safetyNotChecked,
          locale,
          undefined,
          undefined,
          getBrowserSpeechEnvironment(),
        );
        setSafetyNoticeSpoken(true);
      }
      setReviewSpoken(true);
    } catch {
      setError(messages.speechOutputError);
    } finally {
      setSpeaking(false);
    }
  }, [aggregate, items, locale, messages, safetyStatus, speaking, warnings]);

  const recheckSafety = useCallback(async () => {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/safety", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          medicines: items.map((item) => ({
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
        items,
        body.status,
        nextWarnings,
      );
      setWarnings(nextWarnings);
      setSafetyStatus(body.status);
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
              items,
              warnings: nextWarnings,
            }
          : current,
      );
      setReviewSpoken(false);
      setSpokenWarningIds([]);
      setAcknowledgedWarningIds([]);
      setSafetyNoticeSpoken(false);
      setSafetyNoticeAcknowledged(false);
    } catch {
      setError(messages.reviewSafetyUpdateError);
    } finally {
      setSaving(false);
    }
  }, [items, messages.reviewSafetyUpdateError, prescriptionId, repository]);

  const reject = useCallback(async () => {
    setSaving(true);
    setError(null);
    try {
      await repository.rejectDraft(prescriptionId);
      router.push("/scan");
    } catch {
      setError(messages.reviewRejectError);
    } finally {
      setSaving(false);
    }
  }, [messages.reviewRejectError, prescriptionId, repository, router]);

  const confirm = useCallback(async () => {
    if (!aggregate) return;
    setSaving(true);
    setError(null);
    try {
      await confirmReviewSchedule(
        {
          prescriptionId,
          items,
          warnings,
          spokenWarningIds,
          acknowledgedWarningIds,
          safetyNoticeShown: safetyStatus === "not_checked",
          safetyNoticeSpoken,
          safetyNoticeAcknowledged,
          confirmedAt: new Date().toISOString(),
        },
        repository,
      );
      router.push(`/alarms/create/${encodeURIComponent(prescriptionId)}`);
    } catch (caught) {
      setError(
        caught instanceof ScheduleValidationError
          ? messages.reviewFixFields
          : messages.reviewConfirmError,
      );
    } finally {
      setSaving(false);
    }
  }, [
    acknowledgedWarningIds,
    aggregate,
    items,
    messages.reviewConfirmError,
    messages.reviewFixFields,
    prescriptionId,
    repository,
    router,
    safetyNoticeAcknowledged,
    safetyNoticeSpoken,
    spokenWarningIds,
    safetyStatus,
    warnings,
  ]);

  if (!aggregate) {
    return (
      <section aria-labelledby="review-title">
        <PageHeader
          backHref="/scan"
          backLabel={messages.scanTitle}
          title={messages.reviewTitle}
          titleId="review-title"
        />
        {loading ? (
          <div aria-live="polite">
            <p>{messages.loading}</p>
            <SpokenMessage message={messages.loading} />
          </div>
        ) : error ? (
          <StatusBanner tone="danger">{error}</StatusBanner>
        ) : null}
      </section>
    );
  }

  const highWarningsAcknowledged = warnings
    .filter((warning) => warning.severity === "high")
    .every((warning) => acknowledgedWarningIds.includes(warning.warning_id));
  const allWarningsSpoken = warnings.every((warning) =>
    spokenWarningIds.includes(warning.warning_id),
  );
  const safetyReady =
    safetyStatus === "checked" ||
    (safetyStatus === "not_checked" &&
      safetyNoticeSpoken &&
      safetyNoticeAcknowledged);
  const canConfirm =
    items.length > 0 &&
    validationIssues.length === 0 &&
    reviewSpoken &&
    allWarningsSpoken &&
    highWarningsAcknowledged &&
    safetyReady &&
    !saving &&
    !speaking;

  return (
    <section aria-labelledby="review-title" className="review-page">
      <PageHeader
        backHref="/scan"
        backLabel={messages.scanTitle}
        title={messages.reviewTitle}
        titleId="review-title"
      />
      <Card className="review-intro">
        <h2>{messages.reviewExtractedTitle}</h2>
        <p>{messages.reviewExtractedSubtitle}</p>
      </Card>
      {aggregate.prescription.demonstration ? (
        <p className="demonstration-label">{messages.demonstrationData}</p>
      ) : null}
      {error ? <StatusBanner tone="danger">{error}</StatusBanner> : null}

      {safetyStatus === "stale" ? (
        <div className="review-safety-stale">
          <StatusBanner speakable tone="caution">
            {messages.reviewSafetyStale}
          </StatusBanner>
          <Button
            disabled={saving || speaking}
            onClick={() => void recheckSafety()}
            variant="secondary"
          >
            {saving ? messages.processing : messages.reviewRecheckSafety}
          </Button>
        </div>
      ) : null}
      {safetyStatus !== "stale" ? (
        <Card className="review-safety-summary">
          <h2>{messages.reviewSafetyStageTitle}</h2>
          <p>
            {safetyStatus === "checked"
              ? messages.reviewSafetyChecked
              : messages.safetyNotChecked}
          </p>
          <Link
            className="button button--secondary"
            href={`/safety?prescriptionId=${encodeURIComponent(prescriptionId)}`}
          >
            {messages.reviewOpenSafety}
          </Link>
        </Card>
      ) : null}
      {imageUrl ? (
        <details className="review-prescription-image">
          <summary>{messages.reviewViewPrescription}</summary>
          <Image
            alt={messages.capturePreviewAlt}
            height={640}
            src={imageUrl}
            unoptimized
            width={480}
          />
        </details>
      ) : null}

      <h2 className="review-section-title">{messages.reviewMedicineDetails}</h2>
      {items.map((item, index) => {
        const fields: ReviewField[] = [
          "brand_name",
          "salt",
          "strength",
          "quantity",
          "frequency",
          "food_timing",
          "duration_days",
        ];
        return (
          <Card className="review-item" key={item.item_id}>
            <h2>{`${messages.reviewMedicine} ${index + 1}`}</h2>
            {fields.map((field) => {
              const label = messages[fieldLabels[field]];
              const low = item.field_confidence[field] === "low";
              const required =
                field === "brand_name" ||
                field === "quantity" ||
                field === "frequency" ||
                field === "duration_days";
              const issue = validationIssues.find(
                (entry) =>
                  entry.itemId === item.item_id && entry.field === field,
              );
              const value = getFieldValue(item, field);
              const optionalLowConfidence = low && !required;
              return (
                <div
                  className={`review-field${low ? "review-field--low" : ""}`}
                  key={field}
                >
                  <label className="field" htmlFor={`${item.item_id}-${field}`}>
                    <span className="field__label">
                      {label}
                      {low ? (
                        <ConfidenceBadge
                          label={messages.reviewNeedsConfirmation}
                          tone="low"
                        />
                      ) : null}
                    </span>
                    {field === "food_timing" ? (
                      <select
                        aria-invalid={Boolean(issue)}
                        className="field__control"
                        disabled={!editing}
                        id={`${item.item_id}-${field}`}
                        onChange={(event) =>
                          updateField(
                            item.item_id,
                            field,
                            event.currentTarget.value,
                          )
                        }
                        value={value}
                      >
                        <option value="">{messages.reviewNotSpecified}</option>
                        <option value="before">{messages.foodBefore}</option>
                        <option value="after">{messages.foodAfter}</option>
                        <option value="with">{messages.foodWith}</option>
                      </select>
                    ) : (
                      <input
                        aria-invalid={Boolean(issue)}
                        className="field__control"
                        readOnly={!editing}
                        id={`${item.item_id}-${field}`}
                        inputMode={
                          field === "duration_days" ? "numeric" : undefined
                        }
                        onChange={(event) =>
                          updateField(
                            item.item_id,
                            field,
                            event.currentTarget.value,
                          )
                        }
                        type={field === "duration_days" ? "number" : "text"}
                        value={value}
                      />
                    )}
                  </label>
                  <Button
                    disabled={
                      !editing || speaking || saving || listeningField !== null
                    }
                    onClick={() => void listenToField(item.item_id, field)}
                    variant="secondary"
                  >
                    {listeningField === `${item.item_id}:${field}`
                      ? messages.listening
                      : messages.reviewEditByVoice}
                  </Button>
                  {low ? (
                    <label className="review-not-listed">
                      <input
                        checked={item.verified_fields.includes(field)}
                        disabled={required && !value.trim()}
                        onChange={(event) =>
                          markFieldReviewed(
                            item.item_id,
                            field,
                            event.currentTarget.checked,
                          )
                        }
                        type="checkbox"
                      />
                      {value
                        ? messages.reviewFieldReviewed
                        : optionalLowConfidence
                          ? messages.reviewNotListed
                          : messages.reviewFieldReviewed}
                    </label>
                  ) : null}
                  {issue ? (
                    <p className="field-error" role="alert">
                      {issue.code === "unresolved"
                        ? messages.reviewUnresolvedField
                        : issue.code === "invalid_duration"
                          ? messages.reviewInvalidDuration
                          : messages.reviewRequiredField}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </Card>
        );
      })}

      {safetyStatus !== "stale" &&
        warnings.map((warning) => {
          const spoken = spokenWarningIds.includes(warning.warning_id);
          const acknowledged = acknowledgedWarningIds.includes(
            warning.warning_id,
          );
          return (
            <Card className="review-warning" key={warning.warning_id}>
              <h2>{messages.reviewSafetyWarning}</h2>
              <p lang="ur" dir="auto">
                {warning.message_ur}
              </p>
              <p>{warning.message_en}</p>
              <ConfidenceBadge
                label={messages[severityLabels[warning.severity]]}
                tone={warning.severity === "high" ? "caution" : "low"}
              />
              {warning.severity === "high" ? (
                <Button
                  disabled={!spoken || acknowledged || saving}
                  onClick={() =>
                    setAcknowledgedWarningIds((current) =>
                      current.includes(warning.warning_id)
                        ? current
                        : [...current, warning.warning_id],
                    )
                  }
                  variant="secondary"
                >
                  {acknowledged
                    ? messages.reviewWarningAcknowledged
                    : messages.reviewAcknowledgeWarning}
                </Button>
              ) : null}
            </Card>
          );
        })}

      {safetyStatus === "checked" ? (
        <StatusBanner tone="information">
          {messages.reviewSafetyChecked}
        </StatusBanner>
      ) : null}
      {safetyStatus === "not_checked" ? (
        <Button
          disabled={!safetyNoticeSpoken || safetyNoticeAcknowledged || saving}
          onClick={() => setSafetyNoticeAcknowledged(true)}
          variant="secondary"
        >
          {safetyNoticeAcknowledged
            ? messages.reviewSafetyAcknowledged
            : messages.reviewAcknowledgeSafety}
        </Button>
      ) : null}

      <div className="button-row review-actions">
        <StatusBanner tone="information">
          {messages.reviewInformationNotice}
        </StatusBanner>
        <Button
          disabled={saving || speaking}
          onClick={() => setEditing((current) => !current)}
          variant="secondary"
        >
          {editing ? messages.reviewDoneEditing : messages.reviewEditFields}
        </Button>
        <Button
          disabled={speaking || saving}
          onClick={() => void readReviewAloud()}
          variant="secondary"
        >
          {speaking ? messages.speaking : messages.reviewReadAloud}
        </Button>
        <Button
          disabled={editing || !canConfirm}
          onClick={() => void confirm()}
        >
          {messages.confirm}
        </Button>
        <Button
          disabled={saving || speaking}
          onClick={() => void reject()}
          variant="secondary"
        >
          {messages.reviewReject}
        </Button>
      </div>
    </section>
  );
}
