import en from "./en.json";
import ur from "./ur.json";

export type Locale = "ur" | "en";
export type MessageKey = keyof typeof ur;

const dictionaries = {
  ur,
  en,
} satisfies Record<Locale, Record<MessageKey, string>>;

export function getMessages(locale: Locale): Record<MessageKey, string> {
  return dictionaries[locale];
}

export function isLocale(value: string): value is Locale {
  return value === "ur" || value === "en";
}
