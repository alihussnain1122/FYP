"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getDefaultMessages,
  isLocale,
  loadMessages,
  type Locale,
  type Messages,
} from "./catalog";

interface I18nContextValue {
  locale: Locale;
  messages: Messages;
  persistenceError: string | null;
  changeLocale(locale: Locale): Promise<void>;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>("ur");
  const [messages, setMessages] = useState<Messages>(getDefaultMessages);
  const [persistenceError, setPersistenceError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadLocale() {
      try {
        const { ProfileRepository } =
          await import("@/lib/storage/repositories");
        const profile = await new ProfileRepository(
          window.indexedDB,
        ).getOrCreate();
        if (active && isLocale(profile.preferred_language)) {
          const preferredLocale = profile.preferred_language;
          const preferredMessages = await loadMessages(preferredLocale);
          if (!active) return;
          setLocale(preferredLocale);
          setMessages(preferredMessages);
        }
      } catch (error) {
        console.error("Language preference could not be loaded.", error);
        if (active) {
          setPersistenceError(getDefaultMessages().storageError);
        }
      }
    }

    void loadLocale();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ur" ? "rtl" : "ltr";
  }, [locale]);

  const changeLocale = useCallback(async (nextLocale: Locale) => {
    try {
      const nextMessages = await loadMessages(nextLocale);
      const { ProfileRepository } = await import("@/lib/storage/repositories");
      await new ProfileRepository(window.indexedDB).setPreferredLanguage(
        nextLocale,
      );
      setLocale(nextLocale);
      setMessages(nextMessages);
      setPersistenceError(null);
    } catch (error) {
      console.error("Language preference could not be saved.", error);
      setPersistenceError(getDefaultMessages().storageError);
    }
  }, []);

  const value = useMemo(
    () => ({ locale, messages, persistenceError, changeLocale }),
    [changeLocale, locale, messages, persistenceError],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used within I18nProvider.");
  }
  return context;
}
