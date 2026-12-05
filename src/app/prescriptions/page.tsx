"use client";

import { EmptyState, PageHeader } from "@/components/ui";
import { useI18n } from "@/lib/i18n/provider";

export default function PrescriptionsPage() {
  const { messages } = useI18n();
  return (
    <section aria-labelledby="prescriptions-title">
      <PageHeader
        title={messages.pagePrescriptions}
        titleId="prescriptions-title"
      />
      <EmptyState
        icon="icon-prescription"
        title={messages.emptyPrescriptions}
      />
    </section>
  );
}
