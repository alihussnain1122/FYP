import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import * as ReactDOM from "react-dom";
import { AppShell } from "@/components/layout/app-shell";
import { PictogramSprite } from "@/components/pictograms/sprite";
import { PwaProvider } from "@/components/pwa/provider";
import { I18nProvider } from "@/lib/i18n/provider";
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

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  ReactDOM.preload("/fonts/noto-naskh-arabic.woff2", {
    as: "font",
    crossOrigin: "anonymous",
    type: "font/woff2",
  });

  return (
    <html lang="ur" dir="rtl">
      <body>
        <PictogramSprite />
        <I18nProvider>
          <PwaProvider>
            <AppShell>{children}</AppShell>
          </PwaProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
