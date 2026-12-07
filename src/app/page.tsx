"use client";

import { PageHeader, Tile } from "@/components/ui";
import { useI18n } from "@/lib/i18n/provider";

export default function Home() {
  const { messages } = useI18n();
  return (
    <section className="home-page" aria-labelledby="home-title">
      <PageHeader title={messages.greeting} titleId="home-title" />
      <p className="home-description">{messages.homeDescription}</p>
      <div className="tile-grid">
        <Tile
          description={messages.scanInstructions}
          href="/scan"
          icon="icon-camera"
          title={messages.tileScan}
        />
        <Tile
          href="/verify"
          icon="icon-medicine-box"
          title={messages.verifyTitle}
        />
        <Tile href="/ask" icon="icon-speaker" title={messages.chatTitle} />
      </div>
    </section>
  );
}
