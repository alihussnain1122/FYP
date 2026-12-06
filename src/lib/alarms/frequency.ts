import { normalizeEasternArabicDigits } from "@/lib/locale/digits";
import type { FoodTiming } from "@/server/extraction/types";

export type DoseSlot = "morning" | "noon" | "evening" | "night";

export interface DailyTimePreferences {
  wake_time: string;
  breakfast_time: string;
  lunch_time: string;
  dinner_time: string;
  sleep_time: string;
}

export const DEFAULT_MEAL_OFFSET_MINUTES = 30;
export const MEAL_OFFSETS_PENDING_REVIEW = true;

const slotWords: Record<string, DoseSlot> = {
  صبح: "morning",
  دوپہر: "noon",
  شام: "evening",
  رات: "night",
  "سونے سے پہلے": "night",
};

const phraseSlots: Record<string, DoseSlot[]> = {
  "روزانہ ایک بار": ["morning"],
  "دن میں ایک بار": ["morning"],
  "ایک بار روزانہ": ["morning"],
  "روزانہ دو بار": ["morning", "night"],
  "دن میں دو بار": ["morning", "night"],
  "دو بار روزانہ": ["morning", "night"],
  "روزانہ تین بار": ["morning", "noon", "night"],
  "دن میں تین بار": ["morning", "noon", "night"],
  "تین بار روزانہ": ["morning", "noon", "night"],
  "روزانہ چار بار": ["morning", "noon", "evening", "night"],
  "دن میں چار بار": ["morning", "noon", "evening", "night"],
  "چار بار روزانہ": ["morning", "noon", "evening", "night"],
  "سونے سے پہلے": ["night"],
};

const dosePatterns: Record<string, DoseSlot[]> = {
  OD: ["morning"],
  BD: ["morning", "night"],
  TDS: ["morning", "noon", "night"],
  QID: ["morning", "noon", "evening", "night"],
  HS: ["night"],
};

export function parseFrequency(value: string | null): DoseSlot[] | null {
  if (!value?.trim()) return null;
  const normalized = normalizeEasternArabicDigits(value)
    .trim()
    .toLocaleUpperCase("en-US");
  const pattern = dosePatterns[normalized];
  if (pattern) return [...pattern];

  const exactUrduPhrase = phraseSlots[value.trim()];
  if (exactUrduPhrase) return [...exactUrduPhrase];

  if (normalized.includes("سونے سے پہلے")) return ["night"];

  const numericPattern = normalized.match(
    /^\s*(\d+)\s*[-/]\s*(\d+)\s*[-/]\s*(\d+)(?:\s*[-/]\s*(\d+))?\s*$/,
  );
  if (numericPattern) {
    const values = numericPattern.slice(1).filter(Boolean).map(Number);
    if (values.some((count) => count > 1)) return null;
    const slots: DoseSlot[] =
      values.length === 4
        ? ["morning", "noon", "evening", "night"]
        : ["morning", "noon", "night"];
    const result = values.flatMap((count, index) =>
      count === 1 ? [slots[index]] : [],
    );
    return result.length > 0 ? result : null;
  }

  const countPattern = normalized.match(
    /^\s*(\d+)\s*(?:X|TIMES?)\s*(?:DAILY|PER DAY|\/DAY)\s*$/,
  );
  if (countPattern) {
    const count = Number(countPattern[1]);
    if (count === 1) return ["morning"];
    if (count === 2) return ["morning", "night"];
    if (count === 3) return ["morning", "noon", "night"];
    if (count === 4) return ["morning", "noon", "evening", "night"];
    return null;
  }

  const tokens = value
    .trim()
    .split(/[\s,،/|]+/)
    .filter(Boolean);
  if (tokens.length === 0 || tokens.some((token) => !slotWords[token])) {
    return null;
  }
  const slots = tokens.map((token) => slotWords[token]);
  return [...new Set(slots)];
}

function baseTimeForSlot(
  slot: DoseSlot,
  preferences: DailyTimePreferences,
): string {
  switch (slot) {
    case "morning":
      return preferences.wake_time;
    case "noon":
      return preferences.lunch_time;
    case "evening":
      return preferences.dinner_time;
    case "night":
      return preferences.sleep_time;
  }
}

function mealTimeForSlot(
  slot: DoseSlot,
  preferences: DailyTimePreferences,
): string {
  switch (slot) {
    case "morning":
      return preferences.breakfast_time;
    case "noon":
      return preferences.lunch_time;
    case "evening":
    case "night":
      return preferences.dinner_time;
  }
}

function adjustTime(time: string, offsetMinutes: number): string | null {
  const match = time.match(/^(\d{2}):(\d{2})$/);
  if (!match) return null;
  const total = Number(match[1]) * 60 + Number(match[2]) + offsetMinutes;
  if (total < 0 || total >= 24 * 60) return null;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function getDoseTime(
  slot: DoseSlot,
  foodTiming: FoodTiming,
  preferences: DailyTimePreferences,
  mealOffsetMinutes = DEFAULT_MEAL_OFFSET_MINUTES,
): string | null {
  if (!foodTiming) return baseTimeForSlot(slot, preferences);

  const mealTime = mealTimeForSlot(slot, preferences);
  const offset =
    foodTiming === "before"
      ? -mealOffsetMinutes
      : foodTiming === "after"
        ? mealOffsetMinutes
        : 0;
  return adjustTime(mealTime, offset);
}
