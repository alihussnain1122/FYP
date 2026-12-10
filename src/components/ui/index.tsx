"use client";

import Link from "next/link";
import {
  Children,
  useEffect,
  useId,
  useRef,
  type ReactNode,
  type Ref,
} from "react";
import { Pictogram, type PictogramName } from "../pictograms/sprite";
import { SpokenMessage } from "./spoken-message";

export type ButtonVariant = "primary" | "secondary" | "destructive" | "icon";

export function Button({
  children,
  variant = "primary",
  type = "button",
  disabled = false,
  onClick,
  buttonRef,
  className = "",
}: {
  children: ReactNode;
  variant?: ButtonVariant;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  onClick?: () => void;
  buttonRef?: Ref<HTMLButtonElement>;
  className?: string;
}) {
  return (
    <button
      className={`button button--${variant} ${className}`.trim()}
      disabled={disabled}
      onClick={onClick}
      ref={buttonRef}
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
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section className={`card ${className}`.trim()} id={id}>
      {children}
    </section>
  );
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
  disabled = false,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="toggle">
      <span>{label}</span>
      <input
        checked={checked}
        onChange={(event) => onChange(event.currentTarget.checked)}
        disabled={disabled}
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
  speakable = tone === "danger",
}: {
  children: ReactNode;
  tone: "information" | "caution" | "danger";
  speakable?: boolean;
}) {
  const spokenText = Children.toArray(children)
    .filter(
      (child): child is string | number =>
        typeof child === "string" || typeof child === "number",
    )
    .join(" ");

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
      {speakable && spokenText ? <SpokenMessage message={spokenText} /> : null}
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
    <nav aria-label={ariaLabel} className="bottom-navigation">
      {items.map((item) => (
        <Link
          aria-current={item.current ? "page" : undefined}
          className={
            item.current
              ? "bottom-navigation__item is-current"
              : "bottom-navigation__item"
          }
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
      <SpokenMessage message={title} />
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

export function Skeleton({ label }: { label: string }) {
  return <div aria-label={label} className="skeleton" role="progressbar" />;
}
