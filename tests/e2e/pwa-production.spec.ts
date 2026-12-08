import { expect, test } from "@playwright/test";

test("production build registers the root service worker and loads offline", async ({
  page,
}) => {
  test.skip(process.env.PLAYWRIGHT_PRODUCTION_PWA !== "1");
  await page.goto("/");

  const scriptResponse = await page.request.get("/sw.js");
  expect(scriptResponse.ok()).toBe(true);
  expect(scriptResponse.headers()["content-type"]).toContain("javascript");

  const registration = await page.evaluate(async () => {
    const ready = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) =>
        window.setTimeout(
          () => reject(new Error("Service worker registration timed out.")),
          10_000,
        ),
      ),
    ]);
    const worker = ready.active;
    if (!worker) {
      throw new Error("The root service worker has no active worker.");
    }
    if (worker.state !== "activated") {
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(
          () => reject(new Error("Service worker activation timed out.")),
          10_000,
        );
        const onStateChange = () => {
          if (worker.state === "activated") {
            window.clearTimeout(timer);
            worker.removeEventListener("statechange", onStateChange);
            resolve();
          } else if (worker.state === "redundant") {
            window.clearTimeout(timer);
            worker.removeEventListener("statechange", onStateChange);
            reject(new Error("Service worker entered the redundant state."));
          }
        };
        worker.addEventListener("statechange", onStateChange);
      });
    }
    return {
      scope: ready.scope,
      state: worker.state,
    };
  });
  expect(registration).toEqual({
    scope: `${new URL(page.url()).origin}/`,
    state: "activated",
  });

  await page.reload();
  await page.waitForFunction(
    () => navigator.serviceWorker.controller !== null,
    undefined,
    { timeout: 10_000 },
  );
  await expect(page.getByRole("main")).toBeVisible();

  await page.context().setOffline(true);
  await page.goto("/offline-production-probe");
  await expect(
    page.getByRole("heading", { name: "السلام علیکم!" }),
  ).toBeVisible();
});
