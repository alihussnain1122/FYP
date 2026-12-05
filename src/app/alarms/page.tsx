"use client";

import { EmptyState, PageHeader } from "@/components/ui";
import { useI18n } from "@/lib/i18n/provider";

export default function AlarmsPage() {
  const { messages } = useI18n();
  return (
    <section aria-labelledby="alarms-title">
      <PageHeader title={messages.pageAlarms} titleId="alarms-title" />
      <EmptyState icon="icon-alarm" title={messages.emptyAlarms} />
    </section>
  );
}
