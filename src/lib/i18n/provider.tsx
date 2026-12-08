"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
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
import type {
  UserProfile,
  UserProfileSettings,
} from "@/lib/storage/repositories";

interface I18nContextValue {
  locale: Locale;
  messages: Messages;
  persistenceError: string | null;
  profile: UserProfile | null;
  saveProfileSettings(settings: UserProfileSettings): Promise<void>;
  changeLocale(locale: Locale): Promise<void>;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  children,
  initialLocale = "ur",
  initialMessages = getDefaultMessages(),
}: {
  children: ReactNode;
  initialLocale?: Locale;
  initialMessages?: Messages;
}) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [messages, setMessages] = useState<Messages>(initialMessages);
  const [persistenceError, setPersistenceError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const localeChangeVersion = useRef(0);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ur" ? "rtl" : "ltr";
  }, [locale]);

  useEffect(() => {
    let active = true;

    async function loadLocale() {
      try {
        const { ProfileRepository } =
          await import("@/lib/storage/repositories");
        const profile = await new ProfileRepository(
          window.indexedDB,
        ).getOrCreate();
        if (localeChangeVersion.current !== 0) return;
        const speech = await import("@/services/speech");
        speech.setDefaultSpeechRate(profile.voice_speed);
        if (
          active &&
          initialLocale === "ur" &&
          isLocale(profile.preferred_language) &&
          profile.preferred_language !== initialLocale
        ) {
          const preferredLocale = profile.preferred_language;
          const preferredMessages = await loadMessages(preferredLocale);
          if (!active || localeChangeVersion.current !== 0) {
            return;
          }
          setLocale(preferredLocale);
          setMessages(preferredMessages);
          setProfile(profile);
          document.cookie = `rehbar-locale=${preferredLocale}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
        } else if (active) {
          setProfile(profile);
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
  }, [initialLocale]);

  const changeLocale = useCallback(async (nextLocale: Locale) => {
    const version = ++localeChangeVersion.current;
    try {
      const nextMessages = await loadMessages(nextLocale);
      if (version !== localeChangeVersion.current) return;
      const { ProfileRepository } = await import("@/lib/storage/repositories");
      await new ProfileRepository(window.indexedDB).setPreferredLanguage(
        nextLocale,
      );
      if (version !== localeChangeVersion.current) return;
      document.cookie = `rehbar-locale=${nextLocale}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
      document.documentElement.lang = nextLocale;
      document.documentElement.dir = nextLocale === "ur" ? "rtl" : "ltr";
      setLocale(nextLocale);
      setMessages(nextMessages);
      if (version !== localeChangeVersion.current) return;
      const savedProfile = await new ProfileRepository(
        window.indexedDB,
      ).getOrCreate();
      if (version !== localeChangeVersion.current) return;
      const speech = await import("@/services/speech");
      speech.setDefaultSpeechRate(savedProfile.voice_speed);
      setProfile(savedProfile);
      setPersistenceError(null);
    } catch (error) {
      console.error("Language preference could not be saved.", error);
      setPersistenceError(getDefaultMessages().storageError);
    }
  }, []);

  const saveProfileSettings = useCallback(
    async (settings: UserProfileSettings) => {
      try {
        const { ProfileRepository } =
          await import("@/lib/storage/repositories");
        const savedProfile = await new ProfileRepository(
          window.indexedDB,
        ).saveSettings(settings);
        const speech = await import("@/services/speech");
        speech.setDefaultSpeechRate(savedProfile.voice_speed);
        setProfile(savedProfile);
        setPersistenceError(null);
      } catch (error) {
        console.error("Profile settings could not be saved.", error);
        setPersistenceError(getDefaultMessages().storageError);
        throw error;
      }
    },
    [],
  );

  const value = useMemo(
    () => ({
      locale,
      messages,
      persistenceError,
      profile,
      saveProfileSettings,
      changeLocale,
    }),
    [
      changeLocale,
      locale,
      messages,
      persistenceError,
      profile,
      saveProfileSettings,
    ],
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
