"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Button,
  Card,
  EmergencyBanner,
  ModalConfirmation,
  PageHeader,
  StatusBanner,
} from "@/components/ui";
import { Pictogram } from "@/components/pictograms/sprite";
import { containsRedFlagPhrase } from "@/lib/chat/red-flag-matcher";
import { isRecord } from "@/server/extraction/types";
import { useI18n } from "@/lib/i18n/provider";
import { SpokenMessage } from "@/components/ui/spoken-message";
import { ChatRepository } from "@/lib/storage/chat-repository";
import type {
  ChatMessageRecord,
  PrescriptionAggregate,
} from "@/lib/storage/health-records";
import { HealthRepository } from "@/lib/storage/health-repository";
import type { GroundingContextItem } from "@/server/chat/grounding";
import {
  createSpeechService,
  getBrowserSpeechEnvironment,
  type SpeechStage,
} from "@/services/speech";
import {
  speakLocalizedText,
  speakUrduWithRomanFallback,
} from "@/services/speech/urdu-speech";

interface ChatApiResult {
  answer: string;
  used_item_ids: string[];
  red_flag: boolean;
}

interface SpeechController {
  listen(language: "ur" | "en"): Promise<string>;
  stopListening(): void;
  setStage(stage: SpeechStage): void;
}

function isChatApiResult(value: unknown): value is ChatApiResult {
  if (!isRecord(value)) return false;
  const record = value;
  return (
    typeof record.answer === "string" &&
    Array.isArray(record.used_item_ids) &&
    record.used_item_ids.every((id) => typeof id === "string") &&
    typeof record.red_flag === "boolean"
  );
}

function contextFromPrescriptions(
  prescriptions: PrescriptionAggregate[],
): GroundingContextItem[] {
  return prescriptions.flatMap(({ items }) =>
    items.flatMap((item) =>
      item.medicine_name
        ? [
            {
              item_id: item.item_id,
              medicine_name: item.medicine_name,
              strength: item.strength,
              quantity: item.quantity,
              frequency: item.frequency,
              food_timing: item.food_timing,
              duration_days: item.duration_days,
            },
          ]
        : [],
    ),
  );
}

export default function AskPage() {
  const { locale, messages, profile } = useI18n();
  const healthRepository = useMemo(() => new HealthRepository(), []);
  const chatRepository = useMemo(() => new ChatRepository(), []);
  const speechController = useRef<SpeechController | null>(null);
  const [context, setContext] = useState<GroundingContextItem[]>([]);
  const [conversation, setConversation] = useState<ChatMessageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speechStage, setSpeechStage] = useState<SpeechStage>("Idle");
  const [error, setError] = useState<string | null>(null);
  const [clearConfirmation, setClearConfirmation] = useState(false);
  const [hasRedFlag, setHasRedFlag] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.all([healthRepository.listConfirmed(), chatRepository.list()])
      .then(([prescriptions, savedConversation]) => {
        if (!active) return;
        setContext(contextFromPrescriptions(prescriptions));
        setConversation(savedConversation);
      })
      .catch(() => {
        if (active) setError(messages.chatStorageError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      speechController.current?.stopListening();
    };
  }, [chatRepository, healthRepository, messages.chatStorageError]);

  const saveExchange = useCallback(
    async (
      userText: string,
      answer: string,
      usedItemIds: string[],
    ): Promise<void> => {
      const timestamp = new Date().toISOString();
      const userMessage: ChatMessageRecord = {
        message_id: crypto.randomUUID(),
        role: "user",
        text: userText,
        used_item_ids: [],
        created_at: timestamp,
      };
      const assistantMessage: ChatMessageRecord = {
        message_id: crypto.randomUUID(),
        role: "assistant",
        text: answer,
        used_item_ids: usedItemIds,
        created_at: new Date(Date.now() + 1).toISOString(),
      };
      await chatRepository.appendExchange(userMessage, assistantMessage);
      setConversation((current) => [...current, userMessage, assistantMessage]);
    },
    [chatRepository],
  );

  const speakAnswer = useCallback(
    async (answer: string) => {
      try {
        if (locale === "ur") {
          const spoken = await speakUrduWithRomanFallback(
            answer,
            profile?.voice_speed,
            setSpeechStage,
          );
          if (spoken === "unavailable") setSpeechStage("OutputError");
        } else {
          await speakLocalizedText(
            answer,
            "en",
            profile?.voice_speed,
            setSpeechStage,
          );
        }
      } catch {
        setSpeechStage("OutputError");
      }
    },
    [locale, profile],
  );

  const sendQuestion = useCallback(
    async (rawQuestion: string) => {
      const text = rawQuestion.trim();
      if (!text || busy) return;
      setQuestion("");
      setError(null);
      setBusy(true);
      const localRedFlag = containsRedFlagPhrase(text);
      setHasRedFlag(localRedFlag);
      let answer: string;
      let usedItemIds: string[] = [];

      if (!navigator.onLine) {
        answer = messages.chatOffline;
      } else {
        speechController.current?.setStage("SendToAssistant");
        try {
          const response = await fetch("/api/chat", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              question: text,
              language: locale,
              medicines: context,
            }),
          });
          if (!response.ok) {
            answer =
              response.status === 503
                ? messages.chatModelError
                : messages.chatOffline;
          } else {
            speechController.current?.setStage("ReceiveResponse");
            const payload: unknown = await response.json();
            if (!isChatApiResult(payload)) {
              answer = messages.chatFallback;
            } else {
              const contextIds = new Set(context.map((item) => item.item_id));
              const citationsValid =
                payload.used_item_ids.every((id) => contextIds.has(id)) &&
                (payload.used_item_ids.length === 0 ||
                  payload.answer !== messages.chatFallback);
              answer = citationsValid ? payload.answer : messages.chatFallback;
              usedItemIds = citationsValid ? payload.used_item_ids : [];
              setHasRedFlag(localRedFlag || payload.red_flag);
            }
          }
        } catch {
          answer = messages.chatOffline;
        }
      }

      speechController.current?.setStage("DisplayText");
      try {
        await saveExchange(text, answer, usedItemIds);
      } catch {
        setError(messages.chatStorageError);
      }
      await speakAnswer(answer);
      setBusy(false);
    },
    [
      busy,
      context,
      locale,
      messages.chatFallback,
      messages.chatModelError,
      messages.chatOffline,
      messages.chatStorageError,
      saveExchange,
      speakAnswer,
    ],
  );

  async function startVoiceInput() {
    if (listening) {
      speechController.current?.stopListening();
      setListening(false);
      return;
    }
    setError(null);
    try {
      const controller = createSpeechService(
        getBrowserSpeechEnvironment(),
        setSpeechStage,
      );
      speechController.current = controller;
      setListening(true);
      const transcript = await controller.listen(locale);
      setListening(false);
      controller.setStage("TextReady");
      setQuestion(transcript);
      await sendQuestion(transcript);
    } catch {
      setListening(false);
      setError(messages.chatInputFallback);
      setSpeechStage("InputError");
    }
  }

  async function clearConversation() {
    try {
      await chatRepository.clear();
      setConversation([]);
      setClearConfirmation(false);
      setError(null);
    } catch {
      setError(messages.chatStorageError);
    }
  }

  const stageMessage =
    speechStage === "CapturingVoice" || speechStage === "SpeechToText"
      ? messages.chatListening
      : speechStage === "SendToAssistant" ||
          speechStage === "ReceiveResponse" ||
          busy
        ? messages.processing
        : speechStage === "TextToSpeech" || speechStage === "PlayAudio"
          ? messages.speaking
          : "";

  return (
    <section aria-labelledby="chat-title" className="chat-page">
      <PageHeader title={messages.chatTitle} titleId="chat-title" />
      {error ? (
        <StatusBanner speakable tone="caution">
          {error}
        </StatusBanner>
      ) : null}
      {hasRedFlag ? <EmergencyBanner title={messages.chatEmergency} /> : null}
      <Card className="chat-panel">
        <p>{messages.chatDisclaimer}</p>
        <div aria-live="polite" className="chat-transcript" role="log">
          {!loading && conversation.length === 0 ? (
            <div className="chat-empty">
              <p>{messages.chatEmpty}</p>
              <SpokenMessage message={messages.chatEmpty} />
            </div>
          ) : null}
          {conversation.map((message) => (
            <article
              className={`chat-message chat-message--${message.role}`}
              key={message.message_id}
            >
              <p>{message.text}</p>
              {message.role === "assistant" ? (
                <Button
                  onClick={() => void speakAnswer(message.text)}
                  variant="secondary"
                >
                  {messages.listen}
                </Button>
              ) : null}
            </article>
          ))}
          {busy ? <p aria-live="polite">{stageMessage}</p> : null}
        </div>
        {loading ? (
          <div aria-live="polite">
            <p>{messages.loading}</p>
            <SpokenMessage message={messages.loading} />
          </div>
        ) : null}
        <label className="field" htmlFor="chat-question">
          <span className="field__label">{messages.chatInputLabel}</span>
          <textarea
            className="field__control chat-input"
            id="chat-question"
            onChange={(event) => setQuestion(event.currentTarget.value)}
            value={question}
          />
        </label>
        <div className="button-row">
          <Button
            disabled={busy || (!question.trim() && context.length === 0)}
            onClick={() => void sendQuestion(question)}
          >
            {messages.chatSend}
          </Button>
          <Button
            className="chat-voice-button"
            disabled={busy || loading}
            onClick={() => void startVoiceInput()}
            variant="secondary"
          >
            <Pictogram
              name={listening ? "icon-microphone-active" : "icon-microphone"}
            />
            {listening ? messages.chatStopVoice : messages.chatStartVoice}
          </Button>
          {conversation.length > 0 ? (
            <Button
              onClick={() => setClearConfirmation(true)}
              variant="secondary"
            >
              {messages.chatClear}
            </Button>
          ) : null}
        </div>
      </Card>
      {speechStage === "OutputError" ? (
        <StatusBanner tone="information">
          {messages.speechOutputError}
        </StatusBanner>
      ) : null}
      {clearConfirmation ? (
        <ModalConfirmation
          cancelLabel={messages.cancel}
          confirmLabel={messages.chatClear}
          description={messages.chatClearDescription}
          onCancel={() => setClearConfirmation(false)}
          onConfirm={() => void clearConversation()}
          title={messages.chatClearTitle}
        />
      ) : null}
    </section>
  );
}
