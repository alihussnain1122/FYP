"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Pictogram } from "@/components/pictograms/sprite";
import { Button, Card, PageHeader, StatusBanner } from "@/components/ui";
import {
  maximumCaptureBytes,
  preprocessCapture,
  type ClarityMetrics,
  type ProcessedCapture,
} from "@/lib/capture/preprocess";
import { useI18n } from "@/lib/i18n/provider";
import type { MessageKey } from "@/lib/i18n/catalog";
import {
  clearTemporaryCaptures,
  deleteTemporaryCapture,
  getTemporaryCapture,
  saveTemporaryCapture,
} from "@/lib/storage/capture-repository";
import type { TemporaryCapture } from "@/lib/storage/capture-repository";
import { toPrescriptionItem } from "@/lib/storage/health-records";
import { HealthRepository } from "@/lib/storage/health-repository";
import {
  createSpeechService,
  getBrowserSpeechEnvironment,
} from "@/services/speech";
import { speakLocalizedText } from "@/services/speech/urdu-speech";
import type {
  ExtractionErrorCode,
  ExtractionProgressStage,
  ExtractionSseEvent,
} from "@/server/extraction/types";

interface ScanClientProps {
  demonstration: boolean;
}

interface StoredProcessedCapture extends ProcessedCapture {
  storageId: string;
}

interface ExtractionView {
  stage: ExtractionProgressStage;
  percent: number;
}

const stages: ExtractionProgressStage[] = [
  "received",
  "preprocessing",
  "run_1",
  "run_2",
  "run_3",
  "voting",
  "safety",
];
const stageMessageKeys: Record<ExtractionProgressStage, MessageKey> = {
  received: "extractStage_received",
  preprocessing: "extractStage_preprocessing",
  run_1: "extractStage_run_1",
  run_2: "extractStage_run_2",
  run_3: "extractStage_run_3",
  voting: "extractStage_voting",
  safety: "extractStage_safety",
};
const errorMessageKeys: Record<ExtractionErrorCode, MessageKey> = {
  model_unavailable: "extractError_model_unavailable",
  retake_photo: "extractError_retake_photo",
  invalid_image: "extractError_invalid_image",
  too_large: "extractError_too_large",
  rate_limited: "extractError_rate_limited",
  internal: "extractError_internal",
};

function isExtractionSseEvent(value: unknown): value is ExtractionSseEvent {
  if (typeof value !== "object" || value === null || !("type" in value)) {
    return false;
  }
  const event = value as Record<string, unknown>;
  if (event.type === "progress") {
    return (
      typeof event.stage === "string" &&
      stages.includes(event.stage as ExtractionProgressStage) &&
      typeof event.percent === "number"
    );
  }
  if (event.type === "error") {
    return (
      typeof event.code === "string" && typeof event.retryable === "boolean"
    );
  }
  return event.type === "result";
}

async function readSse(
  response: Response,
  onEvent: (event: ExtractionSseEvent) => void | Promise<void>,
): Promise<void> {
  if (!response.ok || !response.body) {
    throw new Error("response-unavailable");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      const blocks = pending.split(/\r?\n\r?\n/);
      pending = blocks.pop() ?? "";
      for (const block of blocks) {
        const data = block
          .split(/\r?\n/)
          .find((line) => line.startsWith("data:"))
          ?.slice(5)
          .trim();
        if (!data) continue;
        const parsed: unknown = JSON.parse(data);
        if (!isExtractionSseEvent(parsed)) {
          throw new Error("response-invalid");
        }
        await onEvent(parsed);
      }
      if (done) break;
    }
  } finally {
    reader.releaseLock();
  }
}

export function ScanClient({ demonstration }: ScanClientProps) {
  const router = useRouter();
  const { locale, messages } = useI18n();
  const [capture, setCapture] = useState<StoredProcessedCapture | null>(null);
  const [clarity, setClarity] = useState<ClarityMetrics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<ExtractionErrorCode | null>(null);
  const [loadingCapture, setLoadingCapture] = useState(false);
  const [captureStoreReady, setCaptureStoreReady] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [progress, setProgress] = useState<ExtractionView | null>(null);
  const [safetyNotChecked, setSafetyNotChecked] = useState(false);
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const lastSpokenStage = useRef<ExtractionProgressStage | null>(null);
  const storageErrorCopy = useRef(messages.captureStorageError);

  useEffect(() => {
    storageErrorCopy.current = messages.captureStorageError;
  }, [messages.captureStorageError]);

  useEffect(() => {
    void clearTemporaryCaptures()
      .then(() => setCaptureStoreReady(true))
      .catch(() => {
        setError(storageErrorCopy.current);
        setCaptureStoreReady(true);
      });
  }, []);

  useEffect(
    () => () => {
      if (capture) URL.revokeObjectURL(capture.previewUrl);
    },
    [capture],
  );

  const announce = useCallback(
    async (text: string) => {
      try {
        await speakLocalizedText(
          text,
          locale,
          undefined,
          undefined,
          getBrowserSpeechEnvironment(),
        );
      } catch {
        setSpeechError(messages.speechOutputError);
      }
    },
    [locale, messages.speechOutputError],
  );

  useEffect(() => {
    if (
      !extracting ||
      !progress ||
      lastSpokenStage.current === progress.stage
    ) {
      return;
    }
    lastSpokenStage.current = progress.stage;
    void announce(messages[stageMessageKeys[progress.stage]]);
  }, [announce, extracting, messages, progress]);

  const clearCapture = useCallback(async () => {
    try {
      if (capture) await deleteTemporaryCapture(capture.storageId);
      setCapture(null);
    } catch {
      setError(messages.captureStorageError);
      return;
    }
    setClarity(null);
    setError(null);
    setSpeechError(null);
    setErrorCode(null);
    setProgress(null);
    setSafetyNotChecked(false);
    if (cameraInput.current) cameraInput.current.value = "";
    if (galleryInput.current) galleryInput.current.value = "";
  }, [capture, messages.captureStorageError]);

  const handleFile = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const input = event.currentTarget;
      const file = input.files?.[0];
      if (!file) return;
      setLoadingCapture(true);
      setError(null);
      setSpeechError(null);
      setSafetyNotChecked(false);
      setErrorCode(null);
      try {
        const processed = await preprocessCapture(file);
        let stored: TemporaryCapture;
        try {
          stored = await saveTemporaryCapture(processed.blob);
        } catch {
          setError(messages.captureStorageError);
          return;
        }
        setCapture({ ...processed, storageId: stored.id });
        setClarity(processed.metrics);
        if (!processed.metrics.clear) {
          await announce(messages.captureRetakeSpoken);
        }
      } catch (caught) {
        const code = caught instanceof Error ? caught.message : "";
        setError(
          code === "capture-size"
            ? messages.captureTooLarge
            : code === "capture-type"
              ? messages.captureUnsupported
              : code.startsWith("Local image storage") ||
                  code === "Only temporary capture records can be deleted here."
                ? messages.captureStorageError
                : messages.captureCouldNotProcess,
        );
      } finally {
        setLoadingCapture(false);
        input.value = "";
      }
    },
    [
      announce,
      messages.captureCouldNotProcess,
      messages.captureRetakeSpoken,
      messages.captureStorageError,
      messages.captureTooLarge,
      messages.captureUnsupported,
    ],
  );

  const beginExtraction = useCallback(async () => {
    if (!capture || !clarity?.clear || extracting) return;
    setExtracting(true);
    setError(null);
    setSpeechError(null);
    setErrorCode(null);
    setSafetyNotChecked(false);
    lastSpokenStage.current = null;

    let stored: TemporaryCapture | null;
    try {
      stored = await getTemporaryCapture(capture.storageId);
    } catch {
      setError(messages.captureStorageError);
      setExtracting(false);
      return;
    }
    if (!stored) {
      setError(messages.captureStorageError);
      setExtracting(false);
      return;
    }
    let discardCapture = false;
    try {
      const body = new FormData();
      body.append(
        "image",
        new File([stored.image], "prescription.jpg", {
          type: "image/jpeg",
        }),
      );
      const response = await fetch("/api/extract", {
        method: "POST",
        body,
      });
      await readSse(response, async (event) => {
        if (event.type === "progress") {
          setProgress({ stage: event.stage, percent: event.percent });
          return;
        }
        if (event.type === "error") {
          setErrorCode(event.code);
          setError(messages[errorMessageKeys[event.code]]);
          if (event.code === "retake_photo") {
            discardCapture = true;
            await announce(messages.captureRetakeSpoken);
          }
          return;
        }
        setSafetyNotChecked(event.safety_status === "not_checked");
        if (event.safety_status === "not_checked") {
          await announce(messages.safetyNotChecked);
        } else {
          await announce(messages.extractComplete);
        }
        if (event.items.length === 0) {
          setError(messages.extractNoItems);
          return;
        }
        const prescriptionId = crypto.randomUUID();
        const items = event.items.map((item) =>
          toPrescriptionItem(prescriptionId, item),
        );
        const warnings = event.warnings.map((warning) => ({
          ...warning,
          warning_id: crypto.randomUUID(),
          prescription_id: prescriptionId,
        }));
        await new HealthRepository().createDraft({
          prescriptionId,
          capturedAt: new Date().toISOString(),
          doctorName: null,
          image: new Blob([stored.image], { type: "image/jpeg" }),
          safetyStatus: event.safety_status,
          demonstration: event.demonstration,
          items,
          warnings,
        });
        await deleteTemporaryCapture(capture.storageId);
        setCapture(null);
        setClarity(null);
        router.push(`/review/${encodeURIComponent(prescriptionId)}`);
      });
      if (discardCapture) {
        await deleteTemporaryCapture(capture.storageId);
        setCapture(null);
        setClarity(null);
        if (cameraInput.current) cameraInput.current.value = "";
        if (galleryInput.current) galleryInput.current.value = "";
      }
    } catch (caught) {
      console.error("Prescription extraction failed.", caught);
      const offline = !navigator.onLine;
      const message = offline
        ? messages.internetNeeded
        : messages.extractError_internal;
      setError(message);
      if (offline) await announce(message);
    } finally {
      setExtracting(false);
    }
  }, [announce, capture, clarity?.clear, extracting, messages, router]);

  const captureLabel = loadingCapture
    ? messages.capturePreparing
    : messages.captureChooseCamera;

  return (
    <div className="scan-page">
      <PageHeader title={messages.scanTitle} titleId="scan-title" />
      {demonstration ? (
        <p className="demonstration-label">Demonstration data</p>
      ) : null}
      {safetyNotChecked ? (
        <StatusBanner tone="caution">{messages.safetyNotChecked}</StatusBanner>
      ) : null}

      <Card className="scan-card">
        <div className="scan-camera-frame">
          <Pictogram
            className="scan-camera-frame__icon"
            name="icon-camera-frame"
          />
          <h2>{messages.scanFrameTitle}</h2>
          <p>{messages.scanFramePrompt}</p>
        </div>
        <div className="scan-actions">
          <input
            accept="image/jpeg,image/png,image/webp,application/pdf"
            aria-label={messages.captureChooseCamera}
            capture="environment"
            className="scan-file-input"
            disabled={!captureStoreReady || loadingCapture || extracting}
            onChange={(event) => void handleFile(event)}
            ref={cameraInput}
            type="file"
          />
          <Button
            disabled={!captureStoreReady || loadingCapture || extracting}
            onClick={() => cameraInput.current?.click()}
          >
            <Pictogram className="scan-action-icon" name="icon-camera" />
            {captureLabel}
          </Button>

          <input
            accept="image/jpeg,image/png,image/webp,application/pdf"
            aria-label={messages.captureChooseGallery}
            className="scan-file-input"
            disabled={!captureStoreReady || loadingCapture || extracting}
            onChange={(event) => void handleFile(event)}
            ref={galleryInput}
            type="file"
          />
          <Button
            disabled={!captureStoreReady || loadingCapture || extracting}
            onClick={() => galleryInput.current?.click()}
            variant="secondary"
          >
            <Pictogram className="scan-action-icon" name="icon-prescription" />
            {messages.captureChooseGallery}
          </Button>
        </div>
        <StatusBanner tone="information">
          {messages.scanClarityNotice}
        </StatusBanner>
        <p className="scan-file-note">
          {messages.captureFileLimit.replace(
            "{size}",
            String(maximumCaptureBytes / 1024 / 1024),
          )}
        </p>
        {capture ? (
          <div className="scan-preview">
            <Image
              alt={messages.capturePreviewAlt}
              height={capture.height}
              src={capture.previewUrl}
              unoptimized
              width={capture.width}
            />
            {clarity?.clear ? (
              <StatusBanner tone="information">
                {messages.captureClear}
              </StatusBanner>
            ) : (
              <StatusBanner tone="caution">
                {messages.captureUnclear}
              </StatusBanner>
            )}
            <div className="button-row">
              <Button
                disabled={extracting || loadingCapture}
                onClick={beginExtraction}
                variant="primary"
              >
                {messages.extractStart}
              </Button>
              <Button
                disabled={extracting || loadingCapture}
                onClick={clearCapture}
                variant="secondary"
              >
                {messages.captureRetake}
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      {error ? <StatusBanner tone="danger">{error}</StatusBanner> : null}
      {speechError ? (
        <StatusBanner tone="caution">{speechError}</StatusBanner>
      ) : null}

      {extracting && progress ? (
        <Card className="scan-progress" aria-live="polite">
          <h2>{messages.extractProgressTitle}</h2>
          <progress
            aria-label={messages.extractProgressTitle}
            max={100}
            value={progress.percent}
          />
          <ol className="progress-list">
            {stages.map((stage) => (
              <li
                aria-current={progress.stage === stage ? "step" : undefined}
                className={
                  stages.indexOf(stage) <= stages.indexOf(progress.stage)
                    ? "progress-step is-complete"
                    : "progress-step"
                }
                key={stage}
              >
                {messages[stageMessageKeys[stage]]}
              </li>
            ))}
          </ol>
        </Card>
      ) : null}

      {errorCode === "model_unavailable" ? (
        <p className="visually-hidden" role="status">
          {messages[errorMessageKeys.model_unavailable]}
        </p>
      ) : null}
    </div>
  );
}
