"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { usePwa } from "@/components/pwa/provider";
import { Button, BottomNavigation, StatusBanner } from "@/components/ui";
import { Pictogram } from "@/components/pictograms/sprite";
import { recordUsabilityScreen } from "@/lib/usability/local-study";

type AlarmRingOverlayComponent = ComponentType<{
  alarmId: string;
  onFinished: () => void;
}>;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { messages, persistenceError } = useI18n();
  const { updateAvailable, updateError, serviceWorkerError, applyUpdate } =
    usePwa();
  const [ring, setRing] = useState<{
    alarmId: string;
    sequence: number;
  } | null>(null);
  const [RingOverlay, setRingOverlay] =
    useState<AlarmRingOverlayComponent | null>(null);
  const [alarmSchedulerError, setAlarmSchedulerError] = useState(false);
  const [alarmMissedNotice, setAlarmMissedNotice] = useState(false);

  useEffect(() => {
    const screen =
      pathname === "/"
        ? "home"
        : pathname.startsWith("/review/")
          ? "review"
          : pathname.startsWith("/alarms/create/")
            ? "schedule"
            : pathname.startsWith("/alarms")
              ? "alarms"
              : pathname.startsWith("/prescriptions")
                ? "prescriptions"
                : pathname.startsWith("/scan")
                  ? "scan"
                  : pathname.startsWith("/safety")
                    ? "safety"
                    : pathname.startsWith("/verify")
                      ? "verify"
                      : pathname.startsWith("/ask")
                        ? "chat"
                        : pathname.startsWith("/profile")
                          ? "profile"
                          : null;
    if (screen) recordUsabilityScreen(screen);
  }, [pathname]);

  useEffect(() => {
    let active = true;
    let stopScheduler: (() => void) | null = null;
    const handleDue = (event: Event) => {
      const alarmId = (event as CustomEvent<{ alarmId?: unknown }>).detail
        ?.alarmId;
      if (typeof alarmId !== "string" || pathname === "/alarms/ring") return;
      setAlarmMissedNotice(false);
      setRing((current) => ({
        alarmId,
        sequence: current?.alarmId === alarmId ? current.sequence + 1 : 1,
      }));
      void import("@/components/alarms/alarm-ring-overlay")
        .then((module) => {
          if (active) setRingOverlay(() => module.AlarmRingOverlay);
        })
        .catch(() => setAlarmSchedulerError(true));
    };
    const handleMissed = (event: Event) => {
      const alarmId = (event as CustomEvent<{ alarmId?: unknown }>).detail
        ?.alarmId;
      if (typeof alarmId !== "string") return;
      setRing((current) => (current?.alarmId === alarmId ? null : current));
      setAlarmMissedNotice(true);
    };
    const handleSchedulerError = () => setAlarmSchedulerError(true);

    window.addEventListener("rehbar:alarm-due", handleDue);
    window.addEventListener("rehbar:alarm-missed", handleMissed);
    window.addEventListener(
      "rehbar:alarm-scheduler-error",
      handleSchedulerError,
    );
    void import("@/lib/alarms/alarm-scheduler")
      .then(({ startAlarmScheduler }) => {
        if (active) stopScheduler = startAlarmScheduler();
      })
      .catch(() => {
        if (active) setAlarmSchedulerError(true);
      });

    return () => {
      active = false;
      stopScheduler?.();
      window.removeEventListener("rehbar:alarm-due", handleDue);
      window.removeEventListener("rehbar:alarm-missed", handleMissed);
      window.removeEventListener(
        "rehbar:alarm-scheduler-error",
        handleSchedulerError,
      );
    };
  }, [pathname]);

  useEffect(() => {
    if (pathname !== "/alarms/ring") return;
    const timer = window.setTimeout(() => setRing(null), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  const navigation = [
    { href: "/", icon: "icon-home" as const, label: messages.navHome },
    {
      href: "/prescriptions",
      icon: "icon-prescription" as const,
      label: messages.navPrescriptions,
    },
    {
      href: "/alarms",
      icon: "icon-alarm" as const,
      label: messages.navAlarms,
    },
    {
      href: "/profile",
      icon: "icon-profile" as const,
      label: messages.navProfile,
    },
  ].map((item) => ({
    ...item,
    current:
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href),
  }));

  return (
    <>
      <a className="skip-link" href="#main-content">
        {messages.skipToContent}
      </a>
      <header className="app-topbar">
        <Link aria-label={messages.brand} className="brand-link" href="/">
          <Pictogram className="brand-link__mark" name="brand-mark" />
          <span>{messages.brand}</span>
        </Link>
      </header>
      <div className="app-notices" aria-live="polite">
        {persistenceError ? (
          <StatusBanner tone="danger">{persistenceError}</StatusBanner>
        ) : null}
        {serviceWorkerError ? (
          <StatusBanner speakable tone="caution">
            {serviceWorkerError}
          </StatusBanner>
        ) : null}
        {updateAvailable ? (
          <div className="update-notice">
            <StatusBanner tone="information">
              {messages.updateAvailable}
            </StatusBanner>
            <Button onClick={applyUpdate} variant="secondary">
              {messages.updateAction}
            </Button>
          </div>
        ) : null}
        {updateError ? (
          <StatusBanner tone="danger">{updateError}</StatusBanner>
        ) : null}
        {alarmSchedulerError ? (
          <StatusBanner speakable tone="caution">
            {messages.alarmSchedulerError}
          </StatusBanner>
        ) : null}
        {alarmMissedNotice ? (
          <StatusBanner speakable tone="caution">
            {messages.alarmMissed}
          </StatusBanner>
        ) : null}
      </div>
      <main
        className={
          pathname === "/alarms/ring"
            ? "app-content app-content--alarm-ring"
            : "app-content"
        }
        id="main-content"
      >
        {children}
      </main>
      {pathname === "/alarms/ring" ? null : (
        <BottomNavigation
          ariaLabel={messages.navigationLabel}
          items={navigation}
        />
      )}
      {ring && RingOverlay && pathname !== "/alarms/ring" ? (
        <RingOverlay
          alarmId={ring.alarmId}
          key={`${ring.alarmId}-${ring.sequence}`}
          onFinished={() => setRing(null)}
        />
      ) : null}
    </>
  );
}
