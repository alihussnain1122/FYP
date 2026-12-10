"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Card, EmptyState, PageHeader, StatusBanner } from "@/components/ui";
import type { PrescriptionAggregate } from "@/lib/storage/health-records";
import { HealthRepository } from "@/lib/storage/health-repository";
import { useI18n } from "@/lib/i18n/provider";
import { SpokenMessage } from "@/components/ui/spoken-message";

function formatCapturedAt(value: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === "ur" ? "ur-PK" : "en-PK", {
    dateStyle: "medium",
  }).format(new Date(value));
}

export function PrescriptionDetailClient({
  prescriptionId,
}: {
  prescriptionId: string;
}) {
  const { locale, messages } = useI18n();
  const repository = useMemo(() => new HealthRepository(), []);
  const [record, setRecord] = useState<PrescriptionAggregate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void repository
      .getPrescription(prescriptionId)
      .then((result) => {
        if (!active) return;
        if (!result || result.prescription.status !== "confirmed") {
          setError(messages.prescriptionDetailUnavailable);
          return;
        }
        setRecord(result);
      })
      .catch(() => {
        if (active) setError(messages.prescriptionStorageError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    messages.prescriptionDetailUnavailable,
    messages.prescriptionStorageError,
    prescriptionId,
    repository,
  ]);

  return (
    <section aria-labelledby="prescription-detail-title">
      <PageHeader
        backHref="/prescriptions"
        backLabel={messages.prescriptionBack}
        title={messages.prescriptionDetails}
        titleId="prescription-detail-title"
      />
      {loading ? (
        <div aria-live="polite" className="prescription-loading">
          <p>{messages.loading}</p>
          <SpokenMessage message={messages.loading} />
        </div>
      ) : error ? (
        <StatusBanner tone="danger">{error}</StatusBanner>
      ) : record ? (
        <>
          <Card className="prescription-detail__summary">
            <p>
              {messages.prescriptionDateLabel}:{" "}
              {formatCapturedAt(record.prescription.captured_at, locale)}
            </p>
            <p>{messages.prescriptionStatusSaved}</p>
            {record.prescription.safety_status === "not_checked" ? (
              <StatusBanner speakable tone="caution">
                {messages.prescriptionSafetyNotChecked}
              </StatusBanner>
            ) : null}
          </Card>
          <h2 className="prescription-detail__heading">
            {messages.prescriptionMedicineList}
          </h2>
          {record.items.length === 0 ? (
            <EmptyState title={messages.prescriptionNoMedicineDetails} />
          ) : (
            <div className="prescription-detail__items">
              {record.items.map((item) => (
                <Card className="prescription-detail__item" key={item.item_id}>
                  <h3>{item.medicine_name ?? messages.reviewNotSpecified}</h3>
                  <dl>
                    <div>
                      <dt>{messages.reviewStrength}</dt>
                      <dd>{item.strength ?? messages.reviewNotSpecified}</dd>
                    </div>
                    <div>
                      <dt>{messages.reviewQuantity}</dt>
                      <dd>{item.quantity ?? messages.reviewNotSpecified}</dd>
                    </div>
                    <div>
                      <dt>{messages.reviewFrequency}</dt>
                      <dd>{item.frequency ?? messages.reviewNotSpecified}</dd>
                    </div>
                    <div>
                      <dt>{messages.reviewFoodTiming}</dt>
                      <dd>
                        {item.food_timing === "before"
                          ? messages.foodBefore
                          : item.food_timing === "after"
                            ? messages.foodAfter
                            : item.food_timing === "with"
                              ? messages.foodWith
                              : messages.reviewNotSpecified}
                      </dd>
                    </div>
                    <div>
                      <dt>{messages.reviewDuration}</dt>
                      <dd>
                        {item.duration_days === null
                          ? messages.reviewNotSpecified
                          : `${item.duration_days} ${messages.reviewDays}`}
                      </dd>
                    </div>
                  </dl>
                </Card>
              ))}
            </div>
          )}
          {record.warnings.length > 0 ? (
            <section
              aria-labelledby="prescription-warnings-title"
              className="prescription-detail__warnings"
            >
              <h2 id="prescription-warnings-title">
                {messages.reviewSafetyWarning}
              </h2>
              {record.warnings.map((warning) => (
                <StatusBanner key={warning.warning_id} tone="caution">
                  {locale === "ur" ? warning.message_ur : warning.message_en}
                </StatusBanner>
              ))}
            </section>
          ) : null}
          <Link
            className="button button--primary"
            href={`/alarms/create/${encodeURIComponent(prescriptionId)}`}
          >
            {messages.prescriptionCreateAlarms}
          </Link>
        </>
      ) : null}
    </section>
  );
}
