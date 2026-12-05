import { mkdirSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("the component gallery is accessible and captured at review viewports", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium-desktop",
    "Gallery screenshots are generated once in the desktop Chromium project.",
  );

  const outputDirectory = join(process.cwd(), "docs", "design");
  mkdirSync(outputDirectory, { recursive: true });

  await page.goto("/design");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  for (const viewport of [
    { width: 360, height: 640 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
  ]) {
    await page.setViewportSize(viewport);
    await page.screenshot({
      path: join(
        outputDirectory,
        `component-gallery-${viewport.width}x${viewport.height}.png`,
      ),
      animations: "disabled",
    });
  }
});
