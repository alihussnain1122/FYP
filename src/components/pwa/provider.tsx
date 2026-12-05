"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useI18n } from "@/lib/i18n/provider";

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface PwaContextValue {
  canInstall: boolean;
  installError: string | null;
  isIos: boolean;
  isStandalone: boolean;
  serviceWorkerError: string | null;
  updateAvailable: boolean;
  updateError: string | null;
  install(): Promise<void>;
  applyUpdate(): void;
}

const PwaContext = createContext<PwaContextValue | null>(null);

function isStandaloneDisplay(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in window.navigator &&
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true)
  );
}

function isIosDevice(): boolean {
  return (
    /iPad|iPhone|iPod/.test(window.navigator.userAgent) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1)
  );
}

function subscribeToStandaloneChanges(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const displayMode = window.matchMedia("(display-mode: standalone)");
  window.addEventListener("appinstalled", callback);
  displayMode.addEventListener("change", callback);
  return () => {
    window.removeEventListener("appinstalled", callback);
    displayMode.removeEventListener("change", callback);
  };
}

function subscribeToStaticDeviceState(): () => void {
  return () => {};
}

function getServerDeviceState(): boolean {
  return false;
}

function getServiceWorkerSupport(): boolean {
  return typeof navigator !== "undefined" && "serviceWorker" in navigator;
}

export function PwaProvider({ children }: { children: ReactNode }) {
  const { messages } = useI18n();
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(
    null,
  );
  const isStandalone = useSyncExternalStore(
    subscribeToStandaloneChanges,
    isStandaloneDisplay,
    getServerDeviceState,
  );
  const isIos = useSyncExternalStore(
    subscribeToStaticDeviceState,
    isIosDevice,
    getServerDeviceState,
  );
  const serviceWorkerSupported = useSyncExternalStore(
    subscribeToStaticDeviceState,
    getServiceWorkerSupport,
    getServerDeviceState,
  );
  const [registration, setRegistration] =
    useState<ServiceWorkerRegistration | null>(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [installError, setInstallError] = useState<string | null>(null);
  const [registrationFailed, setRegistrationFailed] = useState(false);
  const serviceWorkerError =
    registrationFailed ||
    (process.env.NODE_ENV === "production" && !serviceWorkerSupported)
      ? messages.serviceWorkerError
      : null;

  useEffect(() => {
    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstallPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);

    if (process.env.NODE_ENV !== "production") {
      return () => {
        window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
        window.removeEventListener("appinstalled", handleInstalled);
      };
    }

    if (!("serviceWorker" in navigator)) {
      return () => {
        window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
        window.removeEventListener("appinstalled", handleInstalled);
      };
    }

    let active = true;
    void navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((serviceWorkerRegistration) => {
        if (!active) return;
        setRegistration(serviceWorkerRegistration);
        setUpdateAvailable(Boolean(serviceWorkerRegistration.waiting));

        serviceWorkerRegistration.addEventListener("updatefound", () => {
          const installing = serviceWorkerRegistration.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (
              installing.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              setUpdateAvailable(true);
            }
          });
        });
      })
      .catch((error: unknown) => {
        console.error("Service worker registration failed.", error);
        if (active) setRegistrationFailed(true);
      });

    return () => {
      active = false;
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    if (!installPrompt) {
      setInstallError(messages.installManual);
      return;
    }
    try {
      await installPrompt.prompt();
      await installPrompt.userChoice;
      setInstallPrompt(null);
      setInstallError(null);
    } catch (error) {
      console.error("PWA installation prompt failed.", error);
      setInstallError(messages.installError);
    }
  }, [installPrompt, messages.installError, messages.installManual]);

  const applyUpdate = useCallback(() => {
    const waitingWorker = registration?.waiting;
    if (!waitingWorker) {
      setUpdateError(messages.updateError);
      return;
    }
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => window.location.reload(),
      { once: true },
    );
    waitingWorker.postMessage({ type: "ACTIVATE_UPDATE" });
    setUpdateError(null);
  }, [messages.updateError, registration]);

  const value = useMemo(
    () => ({
      canInstall: Boolean(installPrompt),
      installError,
      isIos,
      isStandalone,
      serviceWorkerError,
      updateAvailable,
      updateError,
      install,
      applyUpdate,
    }),
    [
      applyUpdate,
      install,
      installError,
      installPrompt,
      isIos,
      isStandalone,
      serviceWorkerError,
      updateAvailable,
      updateError,
    ],
  );

  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>;
}

export function usePwa(): PwaContextValue {
  const context = useContext(PwaContext);
  if (!context) {
    throw new Error("usePwa must be used within PwaProvider.");
  }
  return context;
}
