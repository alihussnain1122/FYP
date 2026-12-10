const enabledKey = "rehbar-usability-enabled";
const startedAtKey = "rehbar-usability-started-at";
const eventsKey = "rehbar-usability-events";
const maximumEvents = 5000;

const screens = [
  "home",
  "scan",
  "review",
  "safety",
  "schedule",
  "alarms",
  "prescriptions",
  "verify",
  "chat",
  "profile",
] as const;

export type UsabilityScreen = (typeof screens)[number];

export interface UsabilityEvent {
  event: "study_started" | "screen_view";
  screen?: UsabilityScreen;
  elapsed_ms: number;
}

function getEvents(): UsabilityEvent[] {
  try {
    const stored: unknown = JSON.parse(
      window.localStorage.getItem(eventsKey) ?? "[]",
    );
    if (!Array.isArray(stored)) return [];
    return stored.filter(
      (entry): entry is UsabilityEvent =>
        typeof entry === "object" &&
        entry !== null &&
        (entry.event === "study_started" || entry.event === "screen_view") &&
        Number.isSafeInteger(entry.elapsed_ms) &&
        (entry.screen === undefined || screens.includes(entry.screen)),
    );
  } catch {
    return [];
  }
}

export function isUsabilityStudyEnabled(): boolean {
  return window.localStorage.getItem(enabledKey) === "true";
}

export function setUsabilityStudyEnabled(enabled: boolean): void {
  if (enabled) {
    const startedAt = Date.now();
    window.localStorage.setItem(enabledKey, "true");
    window.localStorage.setItem(startedAtKey, String(startedAt));
    window.localStorage.setItem(
      eventsKey,
      JSON.stringify([{ event: "study_started", elapsed_ms: 0 }]),
    );
    return;
  }
  window.localStorage.removeItem(enabledKey);
  window.localStorage.removeItem(startedAtKey);
  window.localStorage.removeItem(eventsKey);
}

export function recordUsabilityScreen(screen: UsabilityScreen): void {
  if (!isUsabilityStudyEnabled()) return;
  const startedAt = Number(window.localStorage.getItem(startedAtKey));
  if (!Number.isSafeInteger(startedAt) || startedAt <= 0) return;
  const events = getEvents();
  events.push({
    event: "screen_view",
    screen,
    elapsed_ms: Date.now() - startedAt,
  });
  window.localStorage.setItem(
    eventsKey,
    JSON.stringify(events.slice(-maximumEvents)),
  );
}

export function exportUsabilityEvents(): string {
  return JSON.stringify(
    {
      format: "rehbar-usability-events-v1",
      events: getEvents(),
    },
    null,
    2,
  );
}

export function clearUsabilityEvents(): void {
  window.localStorage.removeItem(eventsKey);
  if (isUsabilityStudyEnabled()) {
    window.localStorage.setItem(
      eventsKey,
      JSON.stringify([{ event: "study_started", elapsed_ms: 0 }]),
    );
  }
}
