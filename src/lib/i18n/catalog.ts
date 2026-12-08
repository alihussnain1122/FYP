import en from "./en.json";
import ur from "./ur.json";

export type Locale = "ur" | "en";
export type MessageKey = keyof typeof ur;
export type Messages = Record<MessageKey, string>;

export function getDefaultMessages(locale: Locale = "ur"): Messages {
  return locale === "en" ? en : ur;
}

export async function loadMessages(locale: Locale): Promise<Messages> {
  if (locale === "ur") return ur;
  return (await import("./en.json")).default;
}

export function isLocale(value: string): value is Locale {
  return value === "ur" || value === "en";
}
