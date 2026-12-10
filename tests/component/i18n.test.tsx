import { IDBFactory } from "fake-indexeddb";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { useI18n, I18nProvider } from "@/lib/i18n/provider";
import { ProfileRepository } from "@/lib/storage/repositories";

function LocaleConsumer() {
  const { locale, messages, changeLocale } = useI18n();
  return (
    <div>
      <span>{messages.brand}</span>
      <span>{locale}</span>
      <button onClick={() => void changeLocale("en")} type="button">
        Switch to English
      </button>
    </div>
  );
}

describe("locale provider", () => {
  it("persists the selected language and updates document direction", async () => {
    const factory = new IDBFactory();
    Object.defineProperty(window, "indexedDB", {
      configurable: true,
      value: factory,
    });

    render(
      <I18nProvider>
        <LocaleConsumer />
      </I18nProvider>,
    );

    expect(await screen.findByText("رہبرِ صحت")).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute("dir", "rtl");

    await userEvent.click(
      screen.getByRole("button", { name: "Switch to English" }),
    );

    expect(
      await screen.findByText("Rehbar e Sehat", {}, { timeout: 15_000 }),
    ).toBeInTheDocument();
    await waitFor(
      () => {
        expect(document.documentElement).toHaveAttribute("lang", "en");
        expect(document.documentElement).toHaveAttribute("dir", "ltr");
      },
      { timeout: 15_000 },
    );
    expect(await new ProfileRepository(factory).getOrCreate()).toMatchObject({
      preferred_language: "en",
    });
  });
});
