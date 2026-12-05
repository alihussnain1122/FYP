"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { usePwa } from "@/components/pwa/provider";
import { Button, BottomNavigation, StatusBanner } from "@/components/ui";
import { Pictogram } from "@/components/pictograms/sprite";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { messages, persistenceError } = useI18n();
  const { updateAvailable, updateError, serviceWorkerError, applyUpdate } =
    usePwa();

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
          <StatusBanner tone="caution">{serviceWorkerError}</StatusBanner>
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
      </div>
      <main className="app-content" id="main-content">
        {children}
      </main>
      <BottomNavigation
        ariaLabel={messages.navigationLabel}
        items={navigation}
      />
    </>
  );
}
