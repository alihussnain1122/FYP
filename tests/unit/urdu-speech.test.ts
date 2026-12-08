import { describe, expect, it, vi } from "vitest";
import type { SpeechEnvironment, SpeechUtteranceLike } from "@/services/speech";
import {
  speakLocalizedText,
  speakUrduWithRomanFallback,
} from "@/services/speech/urdu-speech";

function mockEnvironment(
  voices: Array<{ name: string; lang: string }>,
  onSpeak: (utterance: SpeechUtteranceLike) => void,
): SpeechEnvironment {
  class Utterance implements SpeechUtteranceLike {
    lang = "";
    rate = 1;
    voice: { name: string; lang: string } | null = null;
    onend: (() => void) | null = null;
    onerror: ((event: { error?: string }) => void) | null = null;

    constructor(public text: string) {}
  }

  return {
    SpeechSynthesisUtterance: Utterance,
    speechSynthesis: {
      speak: onSpeak,
      cancel: vi.fn(),
      getVoices: () => voices,
    },
  };
}

describe("Urdu speech fallback", () => {
  it("uses the preferred Urdu Pakistan voice", async () => {
    const utterances: SpeechUtteranceLike[] = [];
    const environment = mockEnvironment(
      [
        { name: "English", lang: "en-US" },
        { name: "Urdu", lang: "ur-PK" },
      ],
      (utterance) => {
        utterances.push(utterance);
        utterance.onend?.();
      },
    );

    await expect(
      speakUrduWithRomanFallback(
        "السلام علیکم",
        1,
        undefined,
        environment,
        vi.fn(),
      ),
    ).resolves.toBe("urdu");
    expect(
      utterances.map(({ text, lang, voice }) => ({
        text,
        lang,
        voice: voice?.lang,
      })),
    ).toEqual([{ text: "السلام علیکم", lang: "ur-PK", voice: "ur-PK" }]);
  });

  it("uses only transliterated text with an English voice when Urdu is missing", async () => {
    const utterances: SpeechUtteranceLike[] = [];
    const environment = mockEnvironment(
      [{ name: "English", lang: "en-US" }],
      (utterance) => {
        utterances.push(utterance);
        utterance.onend?.();
      },
    );

    await expect(
      speakUrduWithRomanFallback(
        "السلام علیکم",
        1,
        undefined,
        environment,
        async () => "Assalam o alaikum",
      ),
    ).resolves.toBe("roman_urdu");
    expect(
      utterances.map(({ text, lang, voice }) => ({
        text,
        lang,
        voice: voice?.lang,
      })),
    ).toEqual([{ text: "Assalam o alaikum", lang: "en", voice: "en-US" }]);
  });

  it("returns displayed-text fallback when no usable voice text is available", async () => {
    const speak = vi.fn();
    const environment = mockEnvironment(
      [{ name: "English", lang: "en-US" }],
      speak,
    );

    await expect(
      speakUrduWithRomanFallback(
        "السلام علیکم",
        1,
        undefined,
        environment,
        async () => null,
      ),
    ).resolves.toBe("unavailable");
    expect(speak).not.toHaveBeenCalled();
  });

  it("never sends Urdu script to an English voice for English-locale text", async () => {
    const utterances: SpeechUtteranceLike[] = [];
    const environment = mockEnvironment(
      [
        { name: "English", lang: "en-US" },
        { name: "Urdu", lang: "ur-PK" },
      ],
      (utterance) => {
        utterances.push(utterance);
        utterance.onend?.();
      },
    );

    await expect(
      speakLocalizedText("اردو عبارت", "en", 1, undefined, environment),
    ).resolves.toBe("urdu");
    expect(
      utterances.map(({ text, lang, voice }) => ({
        text,
        lang,
        voice: voice?.lang,
      })),
    ).toEqual([{ text: "اردو عبارت", lang: "ur-PK", voice: "ur-PK" }]);
  });

  it("waits for voiceschanged and uses the updated voice list", async () => {
    let availableVoices: Array<{ name: string; lang: string }> = [];
    const handler = { current: null as (() => void) | null };
    class Utterance implements SpeechUtteranceLike {
      lang = "";
      rate = 1;
      onend: (() => void) | null = null;
      onerror: ((event: { error?: string }) => void) | null = null;

      constructor(public text: string) {}
    }
    const environment: SpeechEnvironment = {
      SpeechSynthesisUtterance: Utterance,
      speechSynthesis: {
        speak: (utterance) => utterance.onend?.(),
        cancel: vi.fn(),
        getVoices: () => availableVoices,
        get onvoiceschanged() {
          return handler.current;
        },
        set onvoiceschanged(listener) {
          handler.current = listener;
        },
      },
    };

    const result = speakUrduWithRomanFallback(
      "اردو",
      1,
      undefined,
      environment,
      vi.fn(),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    availableVoices = [{ name: "Urdu", lang: "ur-PK" }];
    handler.current?.();

    await expect(result).resolves.toBe("urdu");
  });
});
