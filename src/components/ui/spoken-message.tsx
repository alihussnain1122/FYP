"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { Pictogram } from "@/components/pictograms/sprite";
import { getBrowserSpeechEnvironment } from "@/services/speech";
import { speakLocalizedText } from "@/services/speech/urdu-speech";

export function SpokenMessage({ message }: { message: string }) {
  const { locale, messages, profile } = useI18n();
  const [error, setError] = useState("");
  const [speaking, setSpeaking] = useState(false);

  async function speak() {
    setSpeaking(true);
    setError("");
    try {
      const result = await speakLocalizedText(
        message,
        locale,
        profile?.voice_speed,
        undefined,
        getBrowserSpeechEnvironment(),
      );
      if (result === "unavailable") setError(messages.speechOutputError);
    } catch (caught) {
      console.error("Status message speech failed.", caught);
      setError(messages.speechOutputError);
    } finally {
      setSpeaking(false);
    }
  }

  return (
    <span className="spoken-message">
      <button
        className="button button--secondary spoken-message__button"
        disabled={speaking}
        onClick={() => void speak()}
        type="button"
      >
        <Pictogram name="icon-speaker" />
        {messages.listen}
      </button>
      {error ? (
        <span
          aria-live="polite"
          className="spoken-message__error"
          role="status"
        >
          {error}
        </span>
      ) : null}
    </span>
  );
}
