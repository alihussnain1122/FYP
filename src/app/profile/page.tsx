"use client";

import { InstallCard } from "@/components/pwa/install-card";
import { PageHeader, SegmentedControl } from "@/components/ui";
import { useI18n } from "@/lib/i18n/provider";

export default function ProfilePage() {
  const { locale, messages, changeLocale } = useI18n();
  return (
    <section aria-labelledby="profile-title" className="profile-page">
      <PageHeader title={messages.pageProfile} titleId="profile-title" />
      <div className="settings-group">
        <h2>{messages.language}</h2>
        <SegmentedControl
          label={messages.language}
          onChange={(value) => {
            if (value === "ur" || value === "en") void changeLocale(value);
          }}
          options={[
            { value: "ur", label: messages.languageUrdu },
            { value: "en", label: messages.languageEnglish },
          ]}
          value={locale}
        />
      </div>
      <InstallCard />
    </section>
  );
}
