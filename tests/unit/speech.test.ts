import { describe, expect, it, vi } from "vitest";
import {
  createSpeechService,
  getSpeechCapabilities,
  setDefaultSpeechRate,
  SpeechUnavailableError,
  type SpeechEnvironment,
} from "@/services/speech";

describe("shared speech service", () => {
  it("reports unsupported browser APIs and rejects with a typed error", async () => {
    const environment: SpeechEnvironment = {};

    expect(getSpeechCapabilities(environment)).toEqual({
      recognition: false,
      synthesis: false,
    });
    await expect(
      createSpeechService(environment).speak("text", "ur"),
    ).rejects.toBeInstanceOf(SpeechUnavailableError);
    await expect(
      createSpeechService(environment).listen("ur"),
    ).rejects.toBeInstanceOf(SpeechUnavailableError);
  });

  it("speaks using the requested language and resolves only after playback", async () => {
    const spoken: Array<{ text: string; lang: string }> = [];
    class Utterance {
      lang = "";
      rate = 1;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;

      constructor(public text: string) {}
    }

    const environment: SpeechEnvironment = {
      SpeechSynthesisUtterance: Utterance,
      speechSynthesis: {
        speak: (utterance) => {
          spoken.push({ text: utterance.text, lang: utterance.lang });
          utterance.onend?.();
        },
        cancel: vi.fn(),
        getVoices: () => [{ name: "Urdu voice", lang: "ur-PK" }],
      },
    };

    await createSpeechService(environment).speak("السلام علیکم", "ur");
    await createSpeechService(environment).speak("Hello", "en");

    expect(spoken).toEqual([
      { text: "السلام علیکم", lang: "ur-PK" },
      { text: "Hello", lang: "en" },
    ]);
  });

  it("returns recognized text and surfaces recognition failures", async () => {
    let recognitionLanguage = "";
    class Recognition {
      lang = "";
      interimResults = true;
      onresult: ((event: SpeechRecognitionEventLike) => void) | null = null;
      onerror: ((event: SpeechRecognitionErrorLike) => void) | null = null;
      onend: (() => void) | null = null;

      start() {
        recognitionLanguage = this.lang;
        this.onresult?.({
          results: [[{ transcript: "  sample words  " }]],
        });
      }

      stop() {}
    }

    const environment: SpeechEnvironment = {
      SpeechRecognition: Recognition,
    };
    const result = await createSpeechService(environment).listen("en");

    expect(result).toBe("sample words");
    expect(recognitionLanguage).toBe("en");
  });

  it("applies profile voice speed and follows the output state path", async () => {
    const stages: string[] = [];
    let spokenRate = 0;
    class Utterance {
      lang = "";
      rate = 1;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;

      constructor(public text: string) {}
    }
    const environment: SpeechEnvironment = {
      SpeechSynthesisUtterance: Utterance,
      speechSynthesis: {
        speak: (utterance) => {
          spokenRate = utterance.rate;
          utterance.onend?.();
        },
        cancel: vi.fn(),
      },
    };

    setDefaultSpeechRate(1.4);
    try {
      await createSpeechService(environment, (stage) =>
        stages.push(stage),
      ).speak("Saved details", "en");
    } finally {
      setDefaultSpeechRate(1);
    }

    expect(spokenRate).toBe(1.4);
    expect(stages).toEqual([
      "TextToSpeech",
      "PlayAudio",
      "DisplayText",
      "Idle",
    ]);
  });
});

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionErrorLike {
  error: string;
}
