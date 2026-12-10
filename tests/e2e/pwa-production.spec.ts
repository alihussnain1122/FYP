import { expect, test } from "@playwright/test";

test("TEST-PWA-INITIAL-SSR: production service worker registers and loads offline", async ({
  page,
}, testInfo) => {
  test.skip(process.env.PLAYWRIGHT_PRODUCTION_PWA !== "1");
  test.skip(
    process.platform === "win32" && testInfo.project.name.startsWith("webkit"),
    "Playwright WebKit on Windows does not register this production service worker reliably in the local harness; verify on real iPhone Safari in docs/testing/manual-device-checklist.md.",
  );
  const initialResponse = await page.request.get("/");
  expect(initialResponse.ok()).toBe(true);
  const headers = initialResponse.headers();
  const csp = headers["content-security-policy"];
  const nonce = csp?.match(/script-src[^;]*'nonce-([^']+)'/)?.[1];
  expect(csp).toBeTruthy();
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("object-src 'none'");
  expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
  expect(headers["strict-transport-security"]).toContain("max-age=63072000");
  expect(headers["permissions-policy"]).toContain("camera=(self)");
  expect(headers["permissions-policy"]).toContain("microphone=(self)");
  expect(headers["permissions-policy"]).toContain("notifications=(self)");
  expect(headers["referrer-policy"]).toBe("no-referrer");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  const initialMarkup = (await initialResponse.text()).replace(
    /<script\b[^>]*>[\s\S]*?<\/script>/gi,
    "",
  );
  expect(initialMarkup).not.toContain("آف لائن سہولت شروع نہیں ہو سکی");
  expect(initialMarkup).not.toContain("Offline support could not be started.");
  expect(nonce).toBeTruthy();
  for (const [, attributes] of initialMarkup.matchAll(/<script\b([^>]*)>/gi)) {
    if (!/\bsrc=/.test(attributes)) {
      expect(attributes).toContain(`nonce="${nonce}"`);
    }
  }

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
