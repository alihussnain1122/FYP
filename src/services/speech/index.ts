export type SpeechLanguage = "ur" | "en";
export type SpeechStage =
  | "Idle"
  | "CapturingVoice"
  | "SpeechToText"
  | "TextReady"
  | "InputError"
  | "SendToAssistant"
  | "ReceiveResponse"
  | "TextToSpeech"
  | "PlayAudio"
  | "OutputError"
  | "DisplayText";

export interface SpeechRecognitionResultLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

export interface SpeechRecognitionErrorLike {
  error: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionResultLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

export interface SpeechUtteranceLike {
  text: string;
  lang: string;
  rate: number;
  voice?: SpeechVoiceLike | null;
  onend: (() => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
}

export interface SpeechVoiceLike {
  name: string;
  lang: string;
  default?: boolean;
}

export interface SpeechEnvironment {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  SpeechSynthesisUtterance?: new (text: string) => SpeechUtteranceLike;
  speechSynthesis?: {
    speak(utterance: SpeechUtteranceLike): void;
    cancel(): void;
    getVoices?(): SpeechVoiceLike[];
    onvoiceschanged?: (() => void) | null;
  };
}

let defaultSpeechRate = 1;

export function setDefaultSpeechRate(rate: number): void {
  if (!Number.isFinite(rate) || rate < 0.5 || rate > 2) {
    throw new Error("Speech rate must be between 0.5 and 2.");
  }
  defaultSpeechRate = rate;
}

export class SpeechUnavailableError extends Error {
  constructor(readonly capability: "recognition" | "synthesis") {
    super(`Speech ${capability} is not available in this browser.`);
    this.name = "SpeechUnavailableError";
  }
}

export class SpeechRecognitionError extends Error {
  constructor(readonly code: string) {
    super(`Speech recognition failed: ${code}.`);
    this.name = "SpeechRecognitionError";
  }
}

export class SpeechSynthesisError extends Error {
  constructor(readonly code: string) {
    super(`Speech synthesis failed: ${code}.`);
    this.name = "SpeechSynthesisError";
  }
}

export function getSpeechCapabilities(environment: SpeechEnvironment): {
  recognition: boolean;
  synthesis: boolean;
} {
  return {
    recognition: Boolean(
      environment.SpeechRecognition ?? environment.webkitSpeechRecognition,
    ),
    synthesis: Boolean(
      environment.SpeechSynthesisUtterance && environment.speechSynthesis,
    ),
  };
}

export function createSpeechService(
  environment: SpeechEnvironment,
  onStateChange?: (stage: SpeechStage) => void,
) {
  let stage: SpeechStage = "Idle";
  let activeRecognition: SpeechRecognitionLike | null = null;
  const setStage = (next: SpeechStage) => {
    stage = next;
    onStateChange?.(next);
  };
  return {
    get stage(): SpeechStage {
      return stage;
    },

    setStage,

    listen(language: SpeechLanguage): Promise<string> {
      const Recognition =
        environment.SpeechRecognition ?? environment.webkitSpeechRecognition;
      if (!Recognition) {
        setStage("InputError");
        return Promise.reject(new SpeechUnavailableError("recognition"));
      }

      return new Promise((resolve, reject) => {
        const recognition = new Recognition();
        activeRecognition = recognition;
        let settled = false;
        setStage("CapturingVoice");
        recognition.lang = language === "ur" ? "ur-PK" : "en";
        recognition.interimResults = false;
        setStage("SpeechToText");
        recognition.onresult = (event) => {
          const transcript = event.results[0]?.[0]?.transcript.trim();
          if (transcript) {
            settled = true;
            activeRecognition = null;
            setStage("TextReady");
            resolve(transcript);
          } else {
            settled = true;
            activeRecognition = null;
            setStage("InputError");
            reject(new SpeechRecognitionError("empty-result"));
          }
        };
        recognition.onerror = (event) => {
          settled = true;
          activeRecognition = null;
          setStage("InputError");
          reject(new SpeechRecognitionError(event.error));
        };
        recognition.onend = () => {
          if (!settled) {
            settled = true;
            activeRecognition = null;
            setStage("InputError");
            reject(new SpeechRecognitionError("no-speech"));
          }
        };

        try {
          recognition.start();
        } catch (error) {
          settled = true;
          activeRecognition = null;
          setStage("InputError");
          reject(error);
        }
      });
    },

    speak(
      text: string,
      language: SpeechLanguage,
      rate = defaultSpeechRate,
    ): Promise<void> {
      const { speechSynthesis, SpeechSynthesisUtterance } = environment;
      if (!speechSynthesis || !SpeechSynthesisUtterance) {
        setStage("OutputError");
        setStage("DisplayText");
        setStage("Idle");
        return Promise.reject(new SpeechUnavailableError("synthesis"));
      }

      const utterance = new SpeechSynthesisUtterance(text);
      const voices = speechSynthesis.getVoices?.() ?? [];
      const voice =
        language === "ur"
          ? (voices.find(
              (candidate) => candidate.lang.toLocaleLowerCase("en") === "ur-pk",
            ) ??
            voices.find((candidate) =>
              candidate.lang.toLocaleLowerCase("en").startsWith("ur"),
            ))
          : voices.find((candidate) =>
              candidate.lang.toLocaleLowerCase("en").startsWith("en"),
            );
      if (language === "ur" && !voice) {
        setStage("OutputError");
        setStage("DisplayText");
        setStage("Idle");
        return Promise.reject(new SpeechUnavailableError("synthesis"));
      }
      utterance.lang = language === "ur" ? "ur-PK" : "en";
      utterance.voice = voice ?? null;
      utterance.rate = rate;
      setStage("TextToSpeech");

      return new Promise((resolve, reject) => {
        utterance.onend = () => {
          setStage("PlayAudio");
          setStage("DisplayText");
          setStage("Idle");
          resolve();
        };
        utterance.onerror = (event) => {
          setStage("OutputError");
          setStage("DisplayText");
          setStage("Idle");
          reject(new SpeechSynthesisError(event.error ?? "unknown"));
        };
        try {
          speechSynthesis.speak(utterance);
        } catch (error) {
          setStage("OutputError");
          setStage("DisplayText");
          setStage("Idle");
          reject(error);
        }
      });
    },

    stop(): void {
      environment.speechSynthesis?.cancel();
    },

    stopListening(): void {
      activeRecognition?.stop();
      activeRecognition = null;
    },
  };
}

export function getBrowserSpeechEnvironment(): SpeechEnvironment {
  const browser = window as Window & {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    SpeechSynthesisUtterance?: new (text: string) => SpeechUtteranceLike;
  };
  const synthesis = window.speechSynthesis;
  const browserUtterance = browser.SpeechSynthesisUtterance;
  return {
    SpeechRecognition: browser.SpeechRecognition,
    webkitSpeechRecognition: browser.webkitSpeechRecognition,
    SpeechSynthesisUtterance: browserUtterance,
    speechSynthesis: synthesis
      ? {
          speak: (utterance) =>
            synthesis.speak(utterance as SpeechSynthesisUtterance),
          cancel: () => synthesis.cancel(),
          getVoices: () => synthesis.getVoices(),
          get onvoiceschanged() {
            return synthesis.onvoiceschanged
              ? () => {
                  synthesis.dispatchEvent(new Event("voiceschanged"));
                }
              : null;
          },
          set onvoiceschanged(listener) {
            synthesis.onvoiceschanged = listener ? () => listener() : null;
          },
        }
      : undefined,
  };
}

export async function waitForSpeechVoices(
  environment: SpeechEnvironment,
  timeoutMs = 1000,
): Promise<SpeechVoiceLike[]> {
  const synthesis = environment.speechSynthesis;
  const current = synthesis?.getVoices?.() ?? [];
  if (current.length > 0 || !synthesis || timeoutMs <= 0) return current;

  await new Promise<void>((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout>;
    const previousHandler = synthesis.onvoiceschanged;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      synthesis.onvoiceschanged = previousHandler ?? null;
      resolve();
    };
    timer = setTimeout(finish, timeoutMs);
    synthesis.onvoiceschanged = () => {
      previousHandler?.();
      finish();
    };
  });
  return synthesis.getVoices?.() ?? [];
}
