"use client";

import { useEffect, useState } from "react";
import { Card, PageHeader, StatusBanner, Tile } from "@/components/ui";
import { useI18n } from "@/lib/i18n/provider";
import type { AlarmWithItem } from "@/lib/alarms/alarm-repository";

export default function Home() {
  const { messages } = useI18n();
  const [nextAlarm, setNextAlarm] = useState<AlarmWithItem | null>(null);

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
        {nextAlarm ? (
          <p>
            {nextAlarm.item.medicine_name ?? messages.defaultMedicine} -{" "}
            {nextAlarm.alarm.alarm_time}
          </p>
        ) : (
          <p>{messages.homeNoUpcoming}</p>
        )}
      </Card>
      <StatusBanner tone="caution">{messages.homeSafetyReminder}</StatusBanner>
    </section>
  );
}
