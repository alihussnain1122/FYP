import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("the application shell loads", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "السلام علیکم!",
  );
  const navigation = page.getByRole("navigation", { name: "مرکزی رہنمائی" });
  await expect(navigation.locator("a").nth(0)).toHaveText("ہوم");
  await expect(navigation.locator("a").nth(1)).toHaveText("نسخے");
  await expect(navigation.locator("a").nth(2)).toHaveText("الارم");
  await expect(navigation.locator("a").nth(3)).toHaveText("پروفائل");
});

test("the application shell has no automated accessibility violations", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto("/");

  const { violations } = await new AxeBuilder({ page }).analyze();

  expect(violations).toEqual([]);
});

test("the manifest exposes the install icons and application scope", async ({
  page,
}) => {
  await page.goto("/");
  const manifestResponse = await page.request.get("/manifest.webmanifest");
  expect(manifestResponse.ok()).toBeTruthy();
  const manifest: {
    scope: string;
    icons: Array<{ src: string; sizes: string; purpose?: string }>;
  } = await manifestResponse.json();
  expect(manifest.scope).toBe("/");
  expect(manifest.icons).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ sizes: "192x192" }),
      expect.objectContaining({ sizes: "512x512" }),
      expect.objectContaining({ sizes: "512x512", purpose: "maskable" }),
    ]),
  );
});

test("the profile changes language and the document direction together", async ({
  page,
}) => {
  await page.goto("/profile");
  await page.getByRole("button", { name: "English" }).click();

  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toBeVisible();
});

test("the Android install card uses the captured browser prompt", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium-mobile",
    "The Android browser-prompt flow is exercised in Chromium mobile.",
  );
  await page.goto("/profile");
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        let attempts = 0;
        const dispatchPrompt = () => {
          const event = new Event("beforeinstallprompt", { cancelable: true });
          Object.defineProperties(event, {
            prompt: {
              value: () => {
                document.documentElement.dataset.installPrompt = "called";
                return Promise.resolve();
              },
            },
            userChoice: {
              value: Promise.resolve({
                outcome: "accepted",
                platform: "webapp",
              }),
            },
          });
          window.dispatchEvent(event);
          if (event.defaultPrevented) {
            resolve();
          } else if (attempts++ >= 20) {
            reject(
              new Error("The install prompt listener was not registered."),
            );
          } else {
            window.setTimeout(dispatchPrompt, 50);
          }
        };
        dispatchPrompt();
      }),
  );
  await page.getByRole("button", { name: "ایپ انسٹال کریں" }).click();

  await expect(page.locator("html")).toHaveAttribute(
    "data-install-prompt",
    "called",
  );
});

test("the iOS profile presents the Add to Home Screen steps", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "webkit-mobile",
    "This install guide is specific to iOS Safari.",
  );
  await page.goto("/profile");

  await expect(page.getByRole("listitem").nth(0)).toContainText(
    "شیئر کا بٹن دبائیں",
  );
  await expect(page.getByRole("listitem").nth(1)).toContainText(
    "ہوم اسکرین میں شامل کریں",
  );
});
