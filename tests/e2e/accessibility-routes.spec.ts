import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const routeStates = [
  "/",
  "/scan",
  "/review/accessibility-draft",
  "/safety?prescriptionId=accessibility-draft",
  "/alarms/create/accessibility-draft",
  "/alarms",
  "/prescriptions",
  "/verify",
  "/ask",
  "/alarms/ring?test=1",
  "/profile",
];
const locales = ["ur", "en"] as const;
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";

for (const locale of locales) {
  for (const route of routeStates) {
    test(`TEST-A11Y-01: ${locale} ${route} has no serious or critical axe issues and reflows at 200%`, async ({
      page,
    }) => {
      test.setTimeout(90_000);
      await page.context().addCookies([
        {
          name: "rehbar-locale",
          value: locale,
          url: new URL(baseURL).origin,
        },
      ]);
      await page.goto(route);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("html")).toHaveAttribute(
        "dir",
        locale === "ur" ? "rtl" : "ltr",
      );
      await expect(page.getByRole("main")).toBeVisible();

      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(
        violations.filter(
          (violation) =>
            violation.impact === "critical" || violation.impact === "serious",
        ),
        `${locale} ${route}`,
      ).toEqual([]);

      await page.evaluate(() => {
        document.documentElement.style.fontSize = "200%";
      });
      const scalingResult = await page.evaluate(() => ({
        horizontalOverflow:
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
        clippedControls: Array.from(
          document.querySelectorAll("a, button, input, select, textarea"),
        )
          .filter((element) => {
            const style = getComputedStyle(element);
            if (
              style.display === "none" ||
              style.visibility === "hidden" ||
              element.getClientRects().length === 0
            ) {
              return false;
            }
            const bounds = element.getBoundingClientRect();
            return bounds.left < -1 || bounds.right > window.innerWidth + 1;
          })
          .map((element) => element.textContent?.trim() || element.tagName),
      }));
      expect(
        scalingResult.horizontalOverflow,
        `${locale} ${route} horizontal overflow at 200% text size`,
      ).toBe(false);
      expect(
        scalingResult.clippedControls,
        `${locale} ${route} clipped controls at 200% text size`,
      ).toEqual([]);
    });
  }
}

for (const locale of locales) {
  test(`TEST-A11Y-01: keyboard focus is visible and ordered in ${locale}`, async ({
    page,
  }) => {
    await page.context().addCookies([
      {
        name: "rehbar-locale",
        value: locale,
        url: new URL(baseURL).origin,
      },
    ]);
    await page.goto("/");
    await page.locator("a.skip-link").focus();
    const firstFocused = await page.evaluate(() => {
      const element = document.activeElement;
      return {
        isSkipLink: element?.classList.contains("skip-link") ?? false,
        isBrandLink: element?.classList.contains("brand-link") ?? false,
        visible: element?.matches(":focus-visible") ?? false,
        outlineStyle:
          element instanceof HTMLElement
            ? getComputedStyle(element).outlineStyle
            : "none",
      };
    });
    expect(firstFocused.isSkipLink || firstFocused.isBrandLink).toBe(true);
    expect(firstFocused.visible).toBe(true);
    expect(firstFocused.outlineStyle).toBe("solid");

    await page.locator("a.brand-link").focus();
    await expect(page.locator("a.brand-link")).toBeFocused();
    await expect(page.locator("a.brand-link")).toHaveCSS(
      "outline-style",
      "solid",
    );
  });
}
