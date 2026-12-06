"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import {
  clearInstallPrompt,
  getInstallPrompt,
  subscribeToInstallPrompt,
} from "./install-prompt-store";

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

export function useInstallFlow(messages: {
  installManual: string;
  installError: string;
}) {
  const installPrompt = useSyncExternalStore(
    subscribeToInstallPrompt,
    getInstallPrompt,
    () => null,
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
  const [installError, setInstallError] = useState<string | null>(null);

  const install = useCallback(async () => {
    if (!installPrompt) {
      setInstallError(messages.installManual);
      return;
    }

    try {
      await installPrompt.prompt();
      await installPrompt.userChoice;
      clearInstallPrompt(installPrompt);
      setInstallError(null);
    } catch (error) {
      console.error("PWA installation prompt failed.", error);
      setInstallError(messages.installError);
    }
  }, [installPrompt, messages.installError, messages.installManual]);

  return {
    canInstall: Boolean(installPrompt),
    install,
    installError,
    isIos,
    isStandalone,
  };
}
