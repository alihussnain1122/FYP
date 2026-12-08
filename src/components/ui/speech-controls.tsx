"use client";

import { useState, useSyncExternalStore, type ChangeEvent } from "react";
import {
  createSpeechService,
  getBrowserSpeechEnvironment,
  getSpeechCapabilities,
  SpeechUnavailableError,
} from "@/services/speech";
import { useI18n } from "@/lib/i18n/provider";
import { speakLocalizedText } from "@/services/speech/urdu-speech";
import { Pictogram } from "../pictograms/sprite";
import { Button } from "./index";

const speechCapabilitySnapshots = {
  none: { recognition: false, synthesis: false },
  recognition: { recognition: true, synthesis: false },
  synthesis: { recognition: false, synthesis: true },
  both: { recognition: true, synthesis: true },
};

function getSpeechCapabilitySnapshot() {
  if (typeof window === "undefined") return speechCapabilitySnapshots.none;
  const { recognition, synthesis } = getSpeechCapabilities(
    getBrowserSpeechEnvironment(),
  );
  if (recognition && synthesis) return speechCapabilitySnapshots.both;
  if (recognition) return speechCapabilitySnapshots.recognition;
  if (synthesis) return speechCapabilitySnapshots.synthesis;
  return speechCapabilitySnapshots.none;
}

function subscribeToStaticCapabilityChanges() {
  return () => {};
}

const serverSpeechCapabilitySnapshot = () => speechCapabilitySnapshots.none;

export function VoiceControl({ speakText = "" }: { speakText?: string }) {
  const { locale, messages } = useI18n();
  const capabilities = useSyncExternalStore(
    subscribeToStaticCapabilityChanges,
    getSpeechCapabilitySnapshot,
    serverSpeechCapabilitySnapshot,
  );
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [speechState, setSpeechState] = useState<
    "idle" | "listening" | "processing" | "speaking" | "error"
  >("idle");
  const speechStateMessage =
    speechState === "listening"
      ? messages.listening
      : speechState === "processing"
        ? messages.processing
        : speechState === "speaking"
          ? messages.speaking
          : null;

  async function listen() {
    setSpeechState("listening");
    try {
      const transcript = await createSpeechService(
        getBrowserSpeechEnvironment(),
      ).listen(locale);
      setSpeechState("processing");
      setText(transcript);
      setStatus(transcript);
      setSpeechState("idle");
    } catch (error) {
      setSpeechState("error");
      console.error("Speech input failed.", error);
      setStatus(
        error instanceof SpeechUnavailableError
          ? messages.speechUnavailable
          : messages.speechInputError,
      );
    }
  }

  async function speak() {
    setSpeechState("speaking");
    try {
      await speakLocalizedText(
        speakText || text,
        locale,
        undefined,
        undefined,
        getBrowserSpeechEnvironment(),
      );
      setSpeechState("idle");
    } catch (error) {
      setSpeechState("error");
      console.error("Speech playback failed.", error);
      setStatus(
        error instanceof SpeechUnavailableError
          ? messages.speechUnavailable
          : messages.speechOutputError,
      );
    }
  }

  function updateText(event: ChangeEvent<HTMLTextAreaElement>) {
    setText(event.currentTarget.value);
  }

  return (
    <div className="voice-control">
      <Button
        disabled={!capabilities.recognition}
        onClick={() => void listen()}
        variant="secondary"
      >
        <Pictogram
          name={
            speechState === "listening"
              ? "icon-microphone-active"
              : "icon-microphone"
          }
        />
        {messages.microphone}
      </Button>
      {!capabilities.recognition ? (
        <label className="field">
          <span className="field__label">{messages.typeInstead}</span>
          <textarea
            className="field__control"
            onChange={updateText}
            rows={2}
            value={text}
          />
        </label>
      ) : null}
      <Button
        disabled={!capabilities.synthesis || (!speakText && !text)}
        onClick={() => void speak()}
        variant="secondary"
      >
        <Pictogram name="icon-speaker" />
        {messages.listen}
      </Button>
      <AudioIndicator
        active={speechState === "speaking"}
        label={messages.listen}
      />
      {speechStateMessage ? (
        <p aria-live="polite" className="voice-control__state">
          {speechStateMessage}
        </p>
      ) : null}
      {status ? (
        <p aria-live="polite" role="status">
          {status}
        </p>
      ) : null}
    </div>
  );
}

export function SpeakButton({
  text,
  label,
}: {
  text: string | string[];
  label: string;
}) {
  const { locale, messages } = useI18n();
  const available = useSyncExternalStore(
    subscribeToStaticCapabilityChanges,
    () => getSpeechCapabilitySnapshot().synthesis,
    () => false,
  );
  const [speaking, setSpeaking] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function speak() {
    setSpeaking(true);
    setErrorMessage("");
    try {
      const phrases = Array.isArray(text) ? text : [text];
      for (const phrase of phrases) {
        await speakLocalizedText(
          phrase,
          locale,
          undefined,
          undefined,
          getBrowserSpeechEnvironment(),
        );
      }
    } catch (error) {
      console.error("Speech playback failed.", error);
      setErrorMessage(
        error instanceof SpeechUnavailableError
          ? messages.speechUnavailable
          : messages.speechOutputError,
      );
    } finally {
      setSpeaking(false);
    }
  }

  return (
    <div className="speak-control">
      <Button
        disabled={!available || speaking}
        onClick={() => void speak()}
        variant="secondary"
      >
        <Pictogram name="icon-speaker" />
        {label}
      </Button>
      <AudioIndicator active={speaking} label={messages.speaking} />
      {!available ? <p role="status">{messages.speechUnavailable}</p> : null}
      {errorMessage ? <p role="status">{errorMessage}</p> : null}
    </div>
  );
}

export function AudioIndicator({
  active,
  label,
}: {
  active: boolean;
  label: string;
}) {
  return (
    <span
      aria-label={label}
      className={`audio-indicator${active ? "is-active" : ""}`}
      role="img"
    >
      <Pictogram name={active ? "icon-speaker-active" : "icon-speaker"} />
    </span>
  );
}
