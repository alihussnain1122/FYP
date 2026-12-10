"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  EmptyState,
  ModalConfirmation,
  PageHeader,
  StatusBanner,
  TextField,
} from "@/components/ui";
import type { PrescriptionAggregate } from "@/lib/storage/health-records";
import { HealthRepository } from "@/lib/storage/health-repository";
import { useI18n } from "@/lib/i18n/provider";
import { formatNumerals } from "@/lib/locale/digits";
import { SpokenMessage } from "@/components/ui/spoken-message";

function formatCapturedAt(value: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === "ur" ? "ur-PK" : "en-PK", {
    dateStyle: "medium",
  }).format(new Date(value));
}

export function PrescriptionListClient() {
  const { locale, messages, profile } = useI18n();
  const repository = useMemo(() => new HealthRepository(), []);
  const [prescriptions, setPrescriptions] = useState<PrescriptionAggregate[]>(
    [],
  );
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadPrescriptions = useCallback(
    () => repository.listConfirmed(),
    [repository],
  );

  useEffect(() => {
    let active = true;
    loadPrescriptions()
      .then((records) => {
        if (active) setPrescriptions(records);
      })
      .catch(() => {
        if (active) {
          setError(messages.prescriptionStorageError);
          setLoadFailed(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadPrescriptions, messages.prescriptionStorageError]);

  const filteredPrescriptions = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return [...prescriptions]
      .sort((left, right) =>
        right.prescription.captured_at.localeCompare(
          left.prescription.captured_at,
        ),
      )
      .filter((record) => {
        if (!normalizedQuery) return true;
        const searchableText = [
          record.prescription.doctor_name,
          record.prescription.prescription_id,
          ...record.items.flatMap((item) => [
            item.medicine_name,
            item.salt,
            item.strength,
          ]),
        ]
          .filter((value): value is string => Boolean(value))
          .join(" ")
          .toLocaleLowerCase();
        return searchableText.includes(normalizedQuery);
      });
  }, [prescriptions, query]);

  const retryLoading = useCallback(async () => {
    setLoading(true);
    setError(null);
    setLoadFailed(false);
    try {
      setPrescriptions(await loadPrescriptions());
    } catch {
      setError(messages.prescriptionStorageError);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [loadPrescriptions, messages.prescriptionStorageError]);

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await repository.deleteConfirmedPrescription(deleteTarget);
      setDeleteTarget(null);
      setPrescriptions(await loadPrescriptions());
    } catch {
      setError(messages.prescriptionDeleteError);
    } finally {
      setDeleting(false);
    }
  }, [
    deleteTarget,
    deleting,
    loadPrescriptions,
    messages.prescriptionDeleteError,
    repository,
  ]);

  return (
    <section aria-labelledby="prescriptions-title">
      <PageHeader
        title={messages.pagePrescriptions}
        titleId="prescriptions-title"
      />
      <p className="page-description">{messages.prescriptionListDescription}</p>

      <TextField
        id="prescription-search"
        label={messages.searchPrescriptions}
        onChange={setQuery}
        type="search"
        value={query}
      />

      {error && !loadFailed ? (
        <StatusBanner tone="danger">{error}</StatusBanner>
      ) : null}
      {loading ? (
        <div aria-live="polite" className="prescription-loading">
          <p>{messages.loading}</p>
          <SpokenMessage message={messages.loading} />
        </div>
      ) : loadFailed ? (
        <Card className="prescription-list__empty">
          <StatusBanner tone="danger">
            {error ?? messages.prescriptionStorageError}
          </StatusBanner>
          <Button onClick={() => void retryLoading()} variant="secondary">
            {messages.retry}
          </Button>
        </Card>
      ) : prescriptions.length === 0 ? (
        <Card className="prescription-list__empty">
          <EmptyState
            icon="icon-prescription"
            title={messages.emptyPrescriptions}
          />
          <Link className="button button--primary" href="/scan">
            {messages.prescriptionNewScan}
          </Link>
        </Card>
      ) : (
        <>
          <div className="prescription-list__section-heading">
            <h2>{messages.prescriptionSavedSection}</h2>
            <span>
              {formatNumerals(
                prescriptions.length,
                profile?.numeral_style ?? "western",
              )}{" "}
              {messages.prescriptionRecordsCount}
            </span>
          </div>
          {filteredPrescriptions.length === 0 ? (
            <EmptyState title={messages.prescriptionSearchNoResults} />
          ) : (
            <div className="prescription-list">
              {filteredPrescriptions.map((record, index) => (
                <Card
                  className="prescription-list__card"
                  key={record.prescription.prescription_id}
                >
                  <div className="prescription-list__card-heading">
                    <h3>
                      {messages.prescriptionNumber}{" "}
                      {formatNumerals(
                        String(index + 1).padStart(3, "0"),
                        profile?.numeral_style ?? "western",
                      )}
                    </h3>
                    <span className="prescription-list__status">
                      {messages.prescriptionStatusSaved}
                    </span>
                  </div>
                  <p className="prescription-list__date">
                    {messages.prescriptionDateLabel}:{" "}
                    {formatCapturedAt(record.prescription.captured_at, locale)}
                  </p>
                  <p className="prescription-list__medicines">
                    {record.items
                      .map(
                        (item) =>
                          item.medicine_name ?? messages.reviewNotSpecified,
                      )
                      .join("، ")}
                  </p>
                  {record.prescription.safety_status === "not_checked" ? (
                    <StatusBanner speakable tone="caution">
                      {messages.prescriptionSafetyNotChecked}
                    </StatusBanner>
                  ) : null}
                  <div className="button-row">
                    <Link
                      className="button button--secondary"
                      href={`/prescriptions/${encodeURIComponent(record.prescription.prescription_id)}`}
                    >
                      {messages.prescriptionDetails}
                    </Link>
                    <Button
                      onClick={() =>
                        setDeleteTarget(record.prescription.prescription_id)
                      }
                      variant="destructive"
                    >
                      {messages.prescriptionDelete}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
          <Card className="prescription-list__footer">
            <p>{messages.prescriptionPrivacyNotice}</p>
            <Link className="button button--primary" href="/scan">
              {messages.prescriptionNewScan}
            </Link>
          </Card>
        </>
      )}

      {deleteTarget ? (
        <ModalConfirmation
          cancelLabel={messages.prescriptionDeleteCancel}
          confirmLabel={
            deleting
              ? messages.prescriptionDeleting
              : messages.prescriptionDeleteConfirm
          }
          description={messages.prescriptionDeleteDescription}
          onCancel={() => {
            if (!deleting) setDeleteTarget(null);
          }}
          onConfirm={() => void confirmDelete()}
          title={messages.prescriptionDeleteTitle}
        />
      ) : null}
    </section>
  );
}
