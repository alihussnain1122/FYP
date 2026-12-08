"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Button, Card, StatusBanner } from "@/components/ui";
import { useI18n } from "@/lib/i18n/provider";
import {
  getBrowserSpeechEnvironment,
  getSpeechCapabilities,
  type SpeechVoiceLike,
} from "@/services/speech";
import { speakUrduWithRomanFallback } from "@/services/speech/urdu-speech";

export function VoiceCheckCard() {
  const { messages, profile } = useI18n();
  const [voices, setVoices] = useState<SpeechVoiceLike[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const recognitionAvailable = useSyncExternalStore(
    () => () => {},
    () => getSpeechCapabilities(getBrowserSpeechEnvironment()).recognition,
    () => false,
  );
  const urduVoice =
    voices.find((voice) => voice.lang.toLocaleLowerCase("en") === "ur-pk") ??
    voices.find((voice) => voice.lang.toLocaleLowerCase("en").startsWith("ur"));
  const englishVoice = voices.find((voice) =>
    voice.lang.toLocaleLowerCase("en").startsWith("en"),
  );

  useEffect(() => {
    const speech = getBrowserSpeechEnvironment().speechSynthesis;
    if (!speech) return;
    const priorHandler = speech.onvoiceschanged;
    const refresh = () => setVoices(speech.getVoices?.() ?? []);
    speech.onvoiceschanged = () => {
      priorHandler?.();
      refresh();
    };
    refresh();
    return () => {
      speech.onvoiceschanged = priorHandler ?? null;
    };
  }, []);

  async function testVoice() {
    if (busy) return;
    setBusy(true);
    setStatus(null);
    try {
      const result = await speakUrduWithRomanFallback(
        messages.profileVoiceTestSentence,
        profile?.voice_speed,
      );
      setStatus(
        result === "unavailable"
          ? messages.speechOutputError
          : result === "urdu"
            ? messages.profileVoiceUrduFound
            : messages.profileVoiceEnglishFound,
      );
    } catch {
      setStatus(messages.speechOutputError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="profile-voice-check">
      <h2>{messages.profileVoiceCheckTitle}</h2>
      <p>
        {urduVoice
          ? `${messages.profileVoiceUrduFound}: ${urduVoice.name} (${urduVoice.lang})`
          : messages.profileVoiceUrduMissing}
      </p>
      <p>
        {englishVoice
          ? `${messages.profileVoiceEnglishFound}: ${englishVoice.name} (${englishVoice.lang})`
          : messages.profileVoiceEnglishMissing}
      </p>
      <p>
        {messages.profileRecognitionUrPk}:{" "}
        {recognitionAvailable
          ? messages.profileRecognitionAvailable
          : messages.profileRecognitionUnavailable}
      </p>
      <p>
        {messages.profileRecognitionEnglish}:{" "}
        {recognitionAvailable
          ? messages.profileRecognitionAvailable
          : messages.profileRecognitionUnavailable}
      </p>
      {!urduVoice ? (
        <div>
          <h3>{messages.profileUrduVoiceInstructions}</h3>
          <p>{messages.profileUrduVoiceAndroid}</p>
          <p>{messages.profileUrduVoiceWindows}</p>
          <p>{messages.profileUrduVoiceIos}</p>
        </div>
      ) : null}
      <Button
        disabled={busy}
        onClick={() => void testVoice()}
        variant="secondary"
      >
        {busy ? messages.speaking : messages.profileVoiceTest}
      </Button>
      {status ? <StatusBanner tone="information">{status}</StatusBanner> : null}
    </Card>
  );
}
