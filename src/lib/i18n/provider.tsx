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
import { getMessages, isLocale, type Locale } from "./catalog";
import { ProfileRepository } from "@/lib/storage/repositories";

interface I18nContextValue {
  locale: Locale;
  messages: ReturnType<typeof getMessages>;
  persistenceError: string | null;
  changeLocale(locale: Locale): Promise<void>;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>("ur");
  const [persistenceError, setPersistenceError] = useState<string | null>(null);
  const messages = useMemo(() => getMessages(locale), [locale]);

  useEffect(() => {
    let active = true;

    async function loadLocale() {
      try {
        const profile = await new ProfileRepository(
          window.indexedDB,
        ).getOrCreate();
        if (active && isLocale(profile.preferred_language)) {
          setLocale(profile.preferred_language);
        }
      } catch {
        if (active) {
          setPersistenceError(getMessages(locale).storageError);
        }
      }
    }

    void loadLocale();
    return () => {
      active = false;
    };
  }, [locale]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ur" ? "rtl" : "ltr";
  }, [locale]);

  const changeLocale = useCallback(async (nextLocale: Locale) => {
    try {
      await new ProfileRepository(window.indexedDB).setPreferredLanguage(
        nextLocale,
      );
      setLocale(nextLocale);
      setPersistenceError(null);
    } catch {
      setPersistenceError(getMessages(nextLocale).storageError);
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
