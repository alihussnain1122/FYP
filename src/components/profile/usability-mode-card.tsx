"use client";

import { useEffect, useState } from "react";
import { Button, Card, Toggle } from "@/components/ui";
import { useI18n } from "@/lib/i18n/provider";
import {
  clearUsabilityEvents,
  exportUsabilityEvents,
  isUsabilityStudyEnabled,
  setUsabilityStudyEnabled,
} from "@/lib/usability/local-study";

export function UsabilityModeCard() {
  const { messages } = useI18n();
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [exported, setExported] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      setEnabled(isUsabilityStudyEnabled());
      setReady(true);
    });
  }, []);

  function downloadEvents() {
    const file = new Blob([exportUsabilityEvents()], {
      type: "application/json",
    });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "rehbar-usability-events.json";
    link.click();
    URL.revokeObjectURL(url);
    setExported(true);
  }

  return (
    <Card className="profile-usability-mode">
      <h2>{messages.profileUsabilityTitle}</h2>
      <p>{messages.profileUsabilityDescription}</p>
      <Toggle
        checked={enabled}
        disabled={!ready}
        label={messages.profileUsabilityToggle}
        onChange={(next) => {
          setUsabilityStudyEnabled(next);
          setEnabled(next);
          setExported(false);
        }}
      />
      <p>{messages.profileUsabilityLocalOnly}</p>
      {enabled ? (
        <div className="profile-usability-actions">
          <Button
            disabled={!ready}
            onClick={downloadEvents}
            variant="secondary"
          >
            {messages.profileUsabilityExport}
          </Button>
          <Button
            disabled={!ready}
            onClick={() => {
              clearUsabilityEvents();
              setExported(false);
            }}
            variant="secondary"
          >
            {messages.profileUsabilityClear}
          </Button>
          {exported ? (
            <p role="status">{messages.profileUsabilityExported}</p>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
