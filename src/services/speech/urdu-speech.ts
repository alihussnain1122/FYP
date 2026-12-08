import {
  createSpeechService,
  getBrowserSpeechEnvironment,
  waitForSpeechVoices,
  type SpeechEnvironment,
  type SpeechStage,
} from "./index";

const romanUrduCache = new Map<string, string>();

async function transliterate(text: string): Promise<string | null> {
  const cached = romanUrduCache.get(text);
  if (cached) return cached;
  const response = await fetch("/api/translit", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!response.ok) return null;
  const payload: unknown = await response.json();
  if (
    typeof payload !== "object" ||
    payload === null ||
    !("romanUrdu" in payload) ||
    typeof payload.romanUrdu !== "string" ||
    payload.romanUrdu.trim().length === 0
  ) {
    return null;
  }
  romanUrduCache.set(text, payload.romanUrdu);
  return payload.romanUrdu;
}

export async function speakUrduWithRomanFallback(
  text: string,
  rate?: number,
  onStateChange?: (stage: SpeechStage) => void,
  environment: SpeechEnvironment = getBrowserSpeechEnvironment(),
  transliterateText = transliterate,
): Promise<"urdu" | "roman_urdu" | "unavailable"> {
  const speech = createSpeechService(environment, onStateChange);
  const voices = await waitForSpeechVoices(environment);
  const hasUrduVoice = voices.some((voice) =>
    voice.lang.toLocaleLowerCase("en").startsWith("ur"),
  );
  const hasEnglishVoice = voices.some((voice) =>
    voice.lang.toLocaleLowerCase("en").startsWith("en"),
  );
  if (hasUrduVoice) {
    try {
      await speech.speak(text, "ur", rate);
      return "urdu";
    } catch (speechError) {
      if (!(speechError instanceof Error)) throw speechError;
    }
  }
  if (!hasEnglishVoice) {
    onStateChange?.("OutputError");
    onStateChange?.("DisplayText");
    onStateChange?.("Idle");
    return "unavailable";
  }
  let romanUrdu: string | null;
  try {
    romanUrdu = await transliterateText(text);
  } catch {
    onStateChange?.("OutputError");
    onStateChange?.("DisplayText");
    onStateChange?.("Idle");
    return "unavailable";
  }
  if (!romanUrdu) {
    onStateChange?.("OutputError");
    onStateChange?.("DisplayText");
    onStateChange?.("Idle");
    return "unavailable";
  }
  try {
    await speech.speak(romanUrdu, "en", rate);
    return "roman_urdu";
  } catch {
    onStateChange?.("OutputError");
    onStateChange?.("DisplayText");
    onStateChange?.("Idle");
    return "unavailable";
  }
}

export async function speakLocalizedText(
  text: string,
  language: "ur" | "en",
  rate?: number,
  onStateChange?: (stage: SpeechStage) => void,
  environment: SpeechEnvironment = getBrowserSpeechEnvironment(),
): Promise<"urdu" | "roman_urdu" | "english" | "unavailable"> {
  const containsUrduScript =
    /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/u.test(
      text,
    );
  if (language === "ur" || containsUrduScript) {
    return speakUrduWithRomanFallback(text, rate, onStateChange, environment);
  }
  await createSpeechService(environment, onStateChange).speak(text, "en", rate);
  return "english";
}

export function clearRomanUrduCacheForTests(): void {
  romanUrduCache.clear();
}
