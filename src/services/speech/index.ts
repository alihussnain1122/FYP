export type SpeechLanguage = "ur" | "en";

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
  onend: (() => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
}

export interface SpeechEnvironment {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  SpeechSynthesisUtterance?: new (text: string) => SpeechUtteranceLike;
  speechSynthesis?: {
    speak(utterance: SpeechUtteranceLike): void;
    cancel(): void;
  };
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

export function createSpeechService(environment: SpeechEnvironment) {
  return {
    listen(language: SpeechLanguage): Promise<string> {
      const Recognition =
        environment.SpeechRecognition ?? environment.webkitSpeechRecognition;
      if (!Recognition) {
        return Promise.reject(new SpeechUnavailableError("recognition"));
      }

      return new Promise((resolve, reject) => {
        const recognition = new Recognition();
        let settled = false;
        recognition.lang = language === "ur" ? "ur-PK" : "en";
        recognition.interimResults = false;
        recognition.onresult = (event) => {
          const transcript = event.results[0]?.[0]?.transcript.trim();
          if (transcript) {
            settled = true;
            resolve(transcript);
          } else {
            settled = true;
            reject(new SpeechRecognitionError("empty-result"));
          }
        };
        recognition.onerror = (event) => {
          settled = true;
          reject(new SpeechRecognitionError(event.error));
        };
        recognition.onend = () => {
          if (!settled) {
            settled = true;
            reject(new SpeechRecognitionError("no-speech"));
          }
        };

        try {
          recognition.start();
        } catch (error) {
          settled = true;
          reject(error);
        }
      });
    },

    speak(text: string, language: SpeechLanguage, rate = 1): Promise<void> {
      const { speechSynthesis, SpeechSynthesisUtterance } = environment;
      if (!speechSynthesis || !SpeechSynthesisUtterance) {
        return Promise.reject(new SpeechUnavailableError("synthesis"));
      }

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language === "ur" ? "ur-PK" : "en";
      utterance.rate = rate;

      return new Promise((resolve, reject) => {
        utterance.onend = resolve;
        utterance.onerror = (event) =>
          reject(new SpeechSynthesisError(event.error ?? "unknown"));
        speechSynthesis.speak(utterance);
      });
    },

    stop(): void {
      environment.speechSynthesis?.cancel();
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
  return {
    SpeechRecognition: browser.SpeechRecognition,
    webkitSpeechRecognition: browser.webkitSpeechRecognition,
    SpeechSynthesisUtterance: browser.SpeechSynthesisUtterance,
    speechSynthesis: synthesis
      ? {
          speak: (utterance) =>
            synthesis.speak(utterance as SpeechSynthesisUtterance),
          cancel: () => synthesis.cancel(),
        }
      : undefined,
  };
}
