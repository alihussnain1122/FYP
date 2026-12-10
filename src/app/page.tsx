"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Card, PageHeader, StatusBanner, Tile } from "@/components/ui";
import { SpokenMessage } from "@/components/ui/spoken-message";
import { useI18n } from "@/lib/i18n/provider";
import type { AlarmWithItem } from "@/lib/alarms/alarm-repository";

export default function Home() {
  const { messages } = useI18n();
  const [nextAlarm, setNextAlarm] = useState<AlarmWithItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    void import("@/lib/alarms/alarm-repository")
      .then(async ({ AlarmRepository }) => {
        const [alarms, { karachiDate }] = await Promise.all([
          new AlarmRepository().listWithItems(),
          import("@/lib/alarms/alarm-time"),
        ]);
        const now = Date.now();
        const date = karachiDate(now);
        const upcoming = alarms
          .filter(
            ({ alarm }) =>
              alarm.is_active &&
              alarm.next_fire_at &&
              alarm.next_fire_at > new Date(now).toISOString() &&
              alarm.start_date <= date &&
              alarm.end_date >= date,
          )
          .sort((a, b) =>
            (a.alarm.next_fire_at ?? "").localeCompare(
              b.alarm.next_fire_at ?? "",
            ),
          )[0];
        if (active) setNextAlarm(upcoming ?? null);
      })
      .catch((error: unknown) => {
        console.error("Upcoming alarm could not be loaded.", error);
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="home-page" aria-labelledby="home-title">
      <PageHeader title={messages.greeting} titleId="home-title" />
      <p className="home-description">{messages.homeDescription}</p>
      <div className="tile-grid">
        <Tile href="/scan" icon="icon-camera" title={messages.tileScan} />
        <Tile href="/alarms" icon="icon-alarm" title={messages.tileAlarms} />
        <Tile
          href="/prescriptions"
          icon="icon-prescription"
          title={messages.tilePrescriptions}
        />
        <Tile href="/ask" icon="icon-speaker" title={messages.tileAsk} />
      </div>
      <Card className="home-upcoming-card">
        <h2>{messages.homeUpcomingTitle}</h2>
        {loading ? (
          <div aria-live="polite">
            <p>{messages.loading}</p>
            <SpokenMessage message={messages.loading} />
          </div>
        ) : error ? (
          <>
            <StatusBanner tone="danger">
              {messages.alarmSchedulerError}
            </StatusBanner>
            <Link className="button button--secondary" href="/alarms">
              {messages.pageAlarms}
            </Link>
          </>
        ) : nextAlarm ? (
          <p>
            {nextAlarm.item.medicine_name ?? messages.defaultMedicine} -{" "}
            {nextAlarm.alarm.alarm_time}
          </p>
        ) : (
          <div>
            <p>{messages.homeNoUpcoming}</p>
            <SpokenMessage message={messages.homeNoUpcoming} />
          </div>
        )}
      </Card>
      <StatusBanner tone="caution">{messages.homeSafetyReminder}</StatusBanner>
    </section>
  );
}
