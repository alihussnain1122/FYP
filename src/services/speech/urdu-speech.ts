import {
  createSpeechService,
  getBrowserSpeechEnvironment,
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
): Promise<"urdu" | "roman_urdu" | "unavailable"> {
  const environment = getBrowserSpeechEnvironment();
  const speech = createSpeechService(environment, onStateChange);
  const voices = environment.speechSynthesis?.getVoices?.() ?? [];
  const hasUrduVoice = voices.some((voice) =>
    voice.lang.toLocaleLowerCase("en").startsWith("ur"),
  );
  const hasEnglishVoice = voices.some((voice) =>
    voice.lang.toLocaleLowerCase("en").startsWith("en"),
  );
  if (voices.length === 0 || hasUrduVoice) {
    try {
      await speech.speak(text, "ur", rate);
      return "urdu";
    } catch (speechError) {
      if (!(speechError instanceof Error)) throw speechError;
    }
  }
  if (voices.length > 0 && !hasUrduVoice && !hasEnglishVoice) {
    return "unavailable";
  }
  const romanUrdu = await transliterate(text);
  if (!romanUrdu) return "unavailable";
  await speech.speak(romanUrdu, "en", rate);
  return "roman_urdu";
}

export function clearRomanUrduCacheForTests(): void {
  romanUrduCache.clear();
}
