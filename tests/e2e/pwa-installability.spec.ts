import { expect, test } from "@playwright/test";

test("the app shell meets install and offline-cache prerequisites", async ({
  page,
}, testInfo) => {
  test.skip(
    process.platform === "win32" && testInfo.project.name.startsWith("webkit"),
    "Windows Playwright WebKit does not reliably register or reload a service worker in this local harness; verify the installed PWA and offline shell on real iPhone Safari.",
  );
  await page.goto("/");

  const manifestResponse = await page.request.get("/manifest.webmanifest");
  expect(manifestResponse.ok()).toBeTruthy();
  const manifest: {
    name: string;
    short_name: string;
    start_url: string;
    scope: string;
    display: string;
    lang: string;
    dir: string;
    icons: Array<{ src: string; sizes: string; purpose?: string }>;
    shortcuts: Array<{ url: string }>;
  } = await manifestResponse.json();
  expect(manifest).toMatchObject({
    name: "Rehbar e Sehat",
    short_name: "Rehbar",
    start_url: "/",
    scope: "/",
    display: "standalone",
    lang: "ur",
    dir: "rtl",
  });
  expect(manifest.shortcuts).toHaveLength(3);

  const iconResults = await Promise.all(
    manifest.icons.map(async ({ src }) => {
      const response = await page.request.get(src);
      return { src, ok: response.ok() };
    }),
  );
  expect(iconResults.every((icon) => icon.ok)).toBe(true);
  expect((await page.request.get("/icons/apple-touch-icon.png")).ok()).toBe(
    true,
  );

  const serviceWorkerResponse = await page.request.get("/sw.js");
  expect(serviceWorkerResponse.ok()).toBeTruthy();
  expect(serviceWorkerResponse.headers()["content-type"]).toContain(
    "javascript",
  );
  const activeWorkerState = await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    const registration = await navigator.serviceWorker.ready;
    const worker = registration.active;
    if (!worker) return null;
    if (registration.scope !== `${location.origin}/`) {
      throw new Error("The service worker does not control the app root.");
    }
    if (worker.state !== "activated") {
      await new Promise<void>((resolve, reject) => {
        const handleStateChange = () => {
          if (worker.state === "activated") {
            worker.removeEventListener("statechange", handleStateChange);
            resolve();
          } else if (worker.state === "redundant") {
            worker.removeEventListener("statechange", handleStateChange);
            reject(new Error("Service worker entered the redundant state."));
          }
        };
        worker.addEventListener("statechange", handleStateChange);
      });
    }
    return worker.state;
  });
  expect(activeWorkerState).toBe("activated");

  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.evaluate(async () => {
    await fetch("/api/installability-check");
  });
  const cachedApiUrls = await page.evaluate(async () => {
    const cacheNames = await caches.keys();
    const cachedRequests = await Promise.all(
      cacheNames.map(async (name) => {
        const cache = await caches.open(name);
        return cache.keys();
      }),
    );
    return cachedRequests
      .flat()
      .map((request) => new URL(request.url).pathname)
      .filter((pathname) => pathname.startsWith("/api/"));
  });
  expect(cachedApiUrls).toEqual([]);

  await page.context().setOffline(true);
  await page.goto("/offline-navigation-probe");
  await expect(
    page.getByRole("heading", { name: "السلام علیکم!" }),
  ).toBeVisible();
});
