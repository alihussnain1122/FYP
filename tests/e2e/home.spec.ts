import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("the application shell loads", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("main", { name: "Rehbar e Sehat" }),
  ).toBeVisible();
});

test("the application shell has no automated accessibility violations", async ({
  page,
}) => {
  await page.goto("/");

  const { violations } = await new AxeBuilder({ page }).analyze();

  expect(violations).toEqual([]);
});
