import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Home from "@/app/page";
import { I18nProvider } from "@/lib/i18n/provider";

describe("home view", () => {
  it("renders the localized home heading and description", () => {
    render(
      <I18nProvider>
        <Home />
      </I18nProvider>,
    );

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "السلام علیکم!",
    );
    expect(
      screen.getByText("آج اپنی ادویات کا شیڈول آسانی سے منظم کریں"),
    ).toBeInTheDocument();
  });
});
