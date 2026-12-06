"use client";

import { SpeakButton } from "@/components/ui/speech-controls";
import { Button, Card, StatusBanner } from "@/components/ui";
import { Pictogram } from "@/components/pictograms/sprite";
import { useI18n } from "@/lib/i18n/provider";
import { useInstallFlow } from "./use-install-flow";

export function InstallCard() {
  const { messages } = useI18n();
  const { canInstall, installError, isIos, isStandalone, install } =
    useInstallFlow(messages);

  return (
    <Card className="install-card">
      <h2>
        <Pictogram name="brand-mark" />
        {messages.installTitle}
      </h2>
      {isStandalone ? (
        <StatusBanner tone="information">{messages.installed}</StatusBanner>
      ) : isIos ? (
        <>
          <ol className="install-steps">
            <li>
              <Pictogram name="icon-share" />
              {messages.iosInstallStepOne}
            </li>
            <li>
              <Pictogram name="icon-plus" />
              {messages.iosInstallStepTwo}
            </li>
          </ol>
          <SpeakButton
            label={messages.listen}
            text={[messages.iosInstallStepOne, messages.iosInstallStepTwo]}
          />
        </>
      ) : canInstall ? (
        <Button onClick={() => void install()}>{messages.installAction}</Button>
      ) : (
        <p>{messages.installManual}</p>
      )}
      {!isStandalone && !isIos ? (
        <SpeakButton label={messages.listen} text={messages.installTitle} />
      ) : null}
      {installError ? (
        <StatusBanner tone="danger">{installError}</StatusBanner>
      ) : null}
    </Card>
  );
}
