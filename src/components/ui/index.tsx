"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type ReactNode,
} from "react";
import {
  createSpeechService,
  getBrowserSpeechEnvironment,
  getSpeechCapabilities,
  SpeechUnavailableError,
} from "@/services/speech";
import { useI18n } from "@/lib/i18n/provider";
import { Pictogram, type PictogramName } from "../pictograms/sprite";

export type ButtonVariant = "primary" | "secondary" | "destructive" | "icon";

const speechCapabilitySnapshots = {
  none: { recognition: false, synthesis: false },
  recognition: { recognition: true, synthesis: false },
  synthesis: { recognition: false, synthesis: true },
  both: { recognition: true, synthesis: true },
};

function getSpeechCapabilitySnapshot() {
  if (typeof window === "undefined") return speechCapabilitySnapshots.none;
  const { recognition, synthesis } = getSpeechCapabilities(
    getBrowserSpeechEnvironment(),
  );
  if (recognition && synthesis) return speechCapabilitySnapshots.both;
  if (recognition) return speechCapabilitySnapshots.recognition;
  if (synthesis) return speechCapabilitySnapshots.synthesis;
  return speechCapabilitySnapshots.none;
}

function subscribeToStaticCapabilityChanges() {
  return () => {};
}

const serverSpeechCapabilitySnapshot = () => speechCapabilitySnapshots.none;

export function Button({
  children,
  variant = "primary",
  type = "button",
  disabled = false,
  onClick,
}: {
  children: ReactNode;
  variant?: ButtonVariant;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      className={`button button--${variant}`}
      disabled={disabled}
      onClick={onClick}
      type={type}
    >
      {children}
    </button>
  );
}

export function Tile({
  href,
  icon,
  title,
  description,
}: {
  href: string;
  icon: PictogramName;
  title: string;
  description?: string;
}) {
  return (
    <Link className="tile" href={href}>
      <Pictogram className="tile__icon" name={icon} />
      <span className="tile__title">{title}</span>
      {description ? (
        <span className="tile__description">{description}</span>
      ) : null}
    </Link>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={`card ${className}`.trim()}>{children}</section>;
}

export function ListItem({
  icon,
  label,
  detail,
  action,
}: {
  icon?: PictogramName;
  label: string;
  detail?: string;
  action?: ReactNode;
}) {
  return (
    <div className="list-item">
      {icon ? <Pictogram className="list-item__icon" name={icon} /> : null}
      <div className="list-item__copy">
        <span className="list-item__label">{label}</span>
        {detail ? <span className="list-item__detail">{detail}</span> : null}
      </div>
      {action ? <div className="list-item__action">{action}</div> : null}
    </div>
  );
}

export function Toggle({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="toggle">
      <span>{label}</span>
      <input
        checked={checked}
        onChange={(event) => onChange(event.currentTarget.checked)}
        type="checkbox"
      />
      <span aria-hidden="true" className="toggle__track" />
    </label>
  );
}

export function TimePicker({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="field" htmlFor={id}>
      <span className="field__label">{label}</span>
      <input
        className="field__control"
        id={id}
        onChange={(event) => onChange(event.currentTarget.value)}
        type="time"
        value={value}
      />
    </label>
  );
}

export function TextField({
  id,
  label,
  value,
  onChange,
  type = "text",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "search";
}) {
  return (
    <label className="field" htmlFor={id}>
      <span className="field__label">{label}</span>
      <input
        className="field__control"
        id={id}
        onChange={(event) => onChange(event.currentTarget.value)}
        type={type}
        value={value}
      />
    </label>
  );
}

export function SegmentedControl({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ value: string; label: string }>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div aria-label={label} className="segmented-control" role="group">
      {options.map((option) => (
        <button
          aria-pressed={option.value === value}
          className="segmented-control__option"
          key={option.value}
          onClick={() => onChange(option.value)}
          type="button"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function StatusBanner({
  children,
  tone,
}: {
  children: ReactNode;
  tone: "information" | "caution" | "danger";
}) {
  return (
    <div
      className={`status-banner status-banner--${tone}`}
      role={tone === "danger" ? "alert" : "status"}
    >
      <Pictogram
        className="status-banner__icon"
        name={tone === "information" ? "icon-check" : "icon-emergency"}
      />
      <span>{children}</span>
    </div>
  );
}

export function EmergencyBanner({ title }: { title: string }) {
  return (
    <div aria-label={title} className="emergency-banner" role="alert">
      <Pictogram className="emergency-banner__icon" name="icon-emergency" />
      <span>{title}</span>
      <a aria-label={`${title} 1122`} href="tel:1122">
        1122
      </a>
    </div>
  );
}

export function WarningCard({
  title,
  severity,
  message,
}: {
  title: string;
  severity: string;
  message: string;
}) {
  return (
    <article className="warning-card">
      <div className="warning-card__header">
        <strong>{title}</strong>
        <ConfidenceBadge label={severity} tone="caution" />
      </div>
      <p>{message}</p>
    </article>
  );
}

export function ConfidenceBadge({
  label,
  tone,
}: {
  label: string;
  tone: "high" | "low" | "caution";
}) {
  return (
    <span className={`confidence-badge confidence-badge--${tone}`}>
      <span aria-hidden="true" className="confidence-badge__marker" />
      {label}
    </span>
  );
}

export function ProgressStepper({
  steps,
  currentStep,
  label,
}: {
  steps: string[];
  currentStep: number;
  label: string;
}) {
  return (
    <ol aria-label={label} className="progress-stepper">
      {steps.map((step, index) => (
        <li
          aria-current={index === currentStep ? "step" : undefined}
          className={index <= currentStep ? "is-complete" : ""}
          key={`${step}-${index}`}
        >
          <span className="progress-stepper__marker">
            {index < currentStep ? <Pictogram name="icon-check" /> : index + 1}
          </span>
          <span>{step}</span>
        </li>
      ))}
    </ol>
  );
}

export interface NavigationItem {
  href: string;
  icon: PictogramName;
  label: string;
  current?: boolean;
}

export function BottomNavigation({
  items,
  ariaLabel,
}: {
  items: NavigationItem[];
  ariaLabel: string;
}) {
  return (
    <nav aria-label={ariaLabel} className="bottom-navigation" dir="rtl">
      {items.map((item) => (
        <Link
          aria-current={item.current ? "page" : undefined}
          className={`bottom-navigation__item${item.current ? "is-current" : ""}`}
          href={item.href}
          key={item.href}
        >
          <Pictogram className="bottom-navigation__icon" name={item.icon} />
          <span>{item.label}</span>
        </Link>
      ))}
    </nav>
  );
}

type PageHeaderProps =
  | { title: string; titleId: string; backHref?: undefined; backLabel?: never }
  | { title: string; titleId: string; backHref: string; backLabel: string };

export function PageHeader({
  title,
  titleId,
  backHref,
  backLabel,
}: PageHeaderProps) {
  return (
    <header className="page-header">
      {backHref ? (
        <Link
          aria-label={backLabel}
          className="page-header__back"
          href={backHref}
        >
          <Pictogram name="icon-chevron" />
        </Link>
      ) : null}
      <h1 id={titleId}>{title}</h1>
    </header>
  );
}

export function EmptyState({
  icon = "icon-prescription",
  title,
  description,
}: {
  icon?: PictogramName;
  title: string;
  description?: string;
}) {
  return (
    <div className="empty-state">
      <Pictogram className="empty-state__icon" name={icon} />
      <p className="empty-state__title">{title}</p>
      {description ? (
        <p className="empty-state__description">{description}</p>
      ) : null}
    </div>
  );
}

export function ModalConfirmation({
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.open = true;
    }
    return () => dialog.close();
  }, []);

  return (
    <dialog
      aria-labelledby={titleId}
      className="modal"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      ref={dialogRef}
    >
      <div className="modal__panel">
        <h2 id={titleId}>{title}</h2>
        <p>{description}</p>
        <div className="button-row">
          <Button onClick={onCancel} variant="secondary">
            {cancelLabel}
          </Button>
          <Button onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </dialog>
  );
}

export function Toast({ message }: { message: string }) {
  return (
    <div className="toast" role="status">
      {message}
    </div>
  );
}

export function VoiceControl({ speakText = "" }: { speakText?: string }) {
  const { locale, messages } = useI18n();
  const capabilities = useSyncExternalStore(
    subscribeToStaticCapabilityChanges,
    getSpeechCapabilitySnapshot,
    serverSpeechCapabilitySnapshot,
  );
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [speechState, setSpeechState] = useState<
    "idle" | "listening" | "processing" | "speaking" | "error"
  >("idle");
  const speechStateMessage =
    speechState === "listening"
      ? messages.listening
      : speechState === "processing"
        ? messages.processing
        : speechState === "speaking"
          ? messages.speaking
          : null;

  async function listen() {
    setSpeechState("listening");
    try {
      const transcript = await createSpeechService(
        getBrowserSpeechEnvironment(),
      ).listen(locale);
      setSpeechState("processing");
      setText(transcript);
      setStatus(transcript);
      setSpeechState("idle");
    } catch (error) {
      setSpeechState("error");
      console.error("Speech input failed.", error);
      setStatus(
        error instanceof SpeechUnavailableError
          ? messages.speechUnavailable
          : messages.speechInputError,
      );
    }
  }

  async function speak() {
    setSpeechState("speaking");
    try {
      await createSpeechService(getBrowserSpeechEnvironment()).speak(
        speakText || text,
        locale,
      );
      setSpeechState("idle");
    } catch (error) {
      setSpeechState("error");
      console.error("Speech playback failed.", error);
      setStatus(
        error instanceof SpeechUnavailableError
          ? messages.speechUnavailable
          : messages.speechOutputError,
      );
    }
  }

  function updateText(event: ChangeEvent<HTMLTextAreaElement>) {
    setText(event.currentTarget.value);
  }

  return (
    <div className="voice-control">
      <Button
        disabled={!capabilities.recognition}
        onClick={() => void listen()}
        variant="secondary"
      >
        <Pictogram
          name={
            speechState === "listening"
              ? "icon-microphone-active"
              : "icon-microphone"
          }
        />
        {messages.microphone}
      </Button>
      {!capabilities.recognition ? (
        <label className="field">
          <span className="field__label">{messages.typeInstead}</span>
          <textarea
            className="field__control"
            onChange={updateText}
            rows={2}
            value={text}
          />
        </label>
      ) : null}
      <Button
        disabled={!capabilities.synthesis || (!speakText && !text)}
        onClick={() => void speak()}
        variant="secondary"
      >
        <Pictogram name="icon-speaker" />
        {messages.listen}
      </Button>
      <AudioIndicator
        active={speechState === "speaking"}
        label={messages.listen}
      />
      {speechStateMessage ? (
        <p aria-live="polite" className="voice-control__state">
          {speechStateMessage}
        </p>
      ) : null}
      {status ? (
        <p aria-live="polite" role="status">
          {status}
        </p>
      ) : null}
    </div>
  );
}

export function SpeakButton({
  text,
  label,
}: {
  text: string | string[];
  label: string;
}) {
  const { locale, messages } = useI18n();
  const available = useSyncExternalStore(
    subscribeToStaticCapabilityChanges,
    () => getSpeechCapabilitySnapshot().synthesis,
    () => false,
  );
  const [speaking, setSpeaking] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function speak() {
    setSpeaking(true);
    setErrorMessage("");
    try {
      const speech = createSpeechService(getBrowserSpeechEnvironment());
      const phrases = Array.isArray(text) ? text : [text];
      for (const phrase of phrases) {
        await speech.speak(phrase, locale);
      }
    } catch (error) {
      console.error("Speech playback failed.", error);
      setErrorMessage(
        error instanceof SpeechUnavailableError
          ? messages.speechUnavailable
          : messages.speechOutputError,
      );
    } finally {
      setSpeaking(false);
    }
  }

  return (
    <div className="speak-control">
      <Button
        disabled={!available || speaking}
        onClick={() => void speak()}
        variant="secondary"
      >
        <Pictogram name="icon-speaker" />
        {label}
      </Button>
      <AudioIndicator active={speaking} label={messages.speaking} />
      {!available ? <p role="status">{messages.speechUnavailable}</p> : null}
      {errorMessage ? <p role="status">{errorMessage}</p> : null}
    </div>
  );
}

export function AudioIndicator({
  active,
  label,
}: {
  active: boolean;
  label: string;
}) {
  return (
    <span
      aria-label={label}
      className={`audio-indicator${active ? "is-active" : ""}`}
      role="img"
    >
      <Pictogram name={active ? "icon-speaker-active" : "icon-speaker"} />
    </span>
  );
}

export function Skeleton({ label }: { label: string }) {
  return <div aria-label={label} className="skeleton" role="progressbar" />;
}
