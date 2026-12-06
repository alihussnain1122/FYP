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
import {
  captureInstallPrompt,
  clearInstallPrompt,
} from "./install-prompt-store";

interface PwaContextValue {
  serviceWorkerError: string | null;
  updateAvailable: boolean;
  updateError: string | null;
  applyUpdate(): void;
}

const PwaContext = createContext<PwaContextValue | null>(null);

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
  const serviceWorkerSupported = useSyncExternalStore(
    subscribeToStaticDeviceState,
    getServiceWorkerSupport,
    getServerDeviceState,
  );
  const [registration, setRegistration] =
    useState<ServiceWorkerRegistration | null>(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [registrationFailed, setRegistrationFailed] = useState(false);
  const serviceWorkerError =
    registrationFailed ||
    (process.env.NODE_ENV === "production" && !serviceWorkerSupported)
      ? messages.serviceWorkerError
      : null;

  useEffect(() => {
    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();
      captureInstallPrompt(event);
    };
    const handleInstalled = () => {
      clearInstallPrompt();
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
      serviceWorkerError,
      updateAvailable,
      updateError,
      applyUpdate,
    }),
    [applyUpdate, serviceWorkerError, updateAvailable, updateError],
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
