import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import * as ReactDOM from "react-dom";
import { cookies } from "next/headers";
import { AppShell } from "@/components/layout/app-shell";
import { PictogramSprite } from "@/components/pictograms/sprite";
import { PwaProvider } from "@/components/pwa/provider";
import { I18nProvider } from "@/lib/i18n/provider";
import type { Messages } from "@/lib/i18n/catalog";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rehbar e Sehat",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/icons/brand-192.png", sizes: "192x192" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  appleWebApp: {
    capable: true,
    title: "Rehbar",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#236651",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const localeCookie = (await cookies()).get("rehbar-locale")?.value;
  const initialLocale = localeCookie === "en" ? "en" : "ur";
  const initialMessages: Messages =
    initialLocale === "en"
      ? (await import("@/lib/i18n/en.json")).default
      : (await import("@/lib/i18n/ur.json")).default;

  ReactDOM.preload("/fonts/noto-naskh-arabic.woff2", {
    as: "font",
    crossOrigin: "anonymous",
    type: "font/woff2",
  });

  return (
    <html lang={initialLocale} dir={initialLocale === "ur" ? "rtl" : "ltr"}>
      <body>
        <PictogramSprite />
        <I18nProvider
          initialLocale={initialLocale}
          initialMessages={initialMessages}
        >
          <PwaProvider>
            <AppShell>{children}</AppShell>
          </PwaProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
