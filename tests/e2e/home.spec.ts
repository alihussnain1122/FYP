import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

function relativeLuminance(color: string): number {
  const channels = color
    .match(/[\d.]+/g)
    ?.slice(0, 3)
    .map(Number);
  if (!channels || channels.length !== 3) {
    throw new Error(`Unexpected computed color: ${color}`);
  }
  const linear = channels.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

function contrastRatio(foreground: string, background: string): number {
  const first = relativeLuminance(foreground);
  const second = relativeLuminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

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

test("the home actions match the right-to-left wireframe positions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const expectedTiles = [
    "نسخہ اسکین کریں",
    "دوائی کے الارم",
    "محفوظ نسخے",
    "صحت سے پوچھیں",
  ];
  await expect(page.locator(".tile__title")).toHaveText(expectedTiles);
  const positions = await Promise.all(
    expectedTiles.map((label) =>
      page
        .getByRole("link", { name: new RegExp(label) })
        .evaluate((element) => {
          const rect = element.getBoundingClientRect();
          return { x: rect.x, y: rect.y };
        }),
    ),
  );
  expect(positions[0].x).toBeGreaterThan(positions[1].x);
  expect(positions[0].y).toBe(positions[1].y);
  expect(positions[2].x).toBeGreaterThan(positions[3].x);
  expect(positions[2].y).toBe(positions[3].y);
  await expect(page.getByRole("heading", { name: "اگلی دوا" })).toBeVisible();
  await expect(
    page.getByText("نسخے کی تفصیلات اور حفاظتی انتباہات"),
  ).toBeVisible();

  await page.setViewportSize({ width: 360, height: 640 });
  const safetyReminder = page.locator(".home-page > .status-banner");
  await expect(safetyReminder).toBeVisible();
  const safetyBounds = await safetyReminder.boundingBox();
  const navigationBounds = await page
    .locator(".bottom-navigation")
    .boundingBox();
  expect(safetyBounds).not.toBeNull();
  expect(navigationBounds).not.toBeNull();
  expect(safetyBounds!.y + safetyBounds!.height).toBeLessThan(
    navigationBounds!.y,
  );
});

test("the application shell has no automated accessibility violations", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto("/");

  const { violations } = await new AxeBuilder({ page }).analyze();

  expect(violations).toEqual([]);
});

test("TEST-A11Y-01: an empty-state message can be spoken in Urdu", async ({
  page,
}) => {
  await page.addInitScript(() => {
    class TestUtterance {
      lang = "";
      rate = 1;
      onend: (() => void) | null = null;
      onerror: ((event: { error?: string }) => void) | null = null;

      constructor(public text: string) {}
    }

    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      configurable: true,
      value: TestUtterance,
    });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => [{ name: "Synthetic Urdu", lang: "ur-PK" }],
        speak: (utterance: TestUtterance) => {
          (window as Window & { __spokenMessage?: string }).__spokenMessage =
            utterance.text;
          window.setTimeout(() => utterance.onend?.(), 0);
        },
        cancel: () => undefined,
      },
    });
  });
  await page.goto("/prescriptions");
  await expect(
    page.getByText("آپ کے محفوظ نسخے یہاں نظر آئیں گے"),
  ).toBeVisible();
  await page.getByRole("button", { name: "جواب سنیں" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as Window & { __spokenMessage?: string }).__spokenMessage,
      ),
    )
    .toBe("آپ کے محفوظ نسخے یہاں نظر آئیں گے");
});

test("profile and alarm diagnostics have no automated accessibility violations", async ({
  page,
}) => {
  test.setTimeout(60_000);
  for (const route of ["/profile", "/alarms"]) {
    await page.goto(route);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations, `Accessibility violations on ${route}`).toEqual([]);
  }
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

test("TEST-I18N-DIR-ROUNDTRIP: language and document direction persist both ways", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto("/profile");
  await page.goto("/prescriptions/unavailable");
  await expect(page.locator("html")).toHaveAttribute("lang", "ur");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator(".page-header__back .pictogram")).toHaveCSS(
    "transform",
    "none",
  );
  await expect(page.locator("body")).toHaveCSS("text-align", "start");
  await page.goto("/profile");
  await page.getByRole("button", { name: "English" }).click();

  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await page.goto("/prescriptions/unavailable");
  await expect(page.locator(".page-header__back .pictogram")).toHaveCSS(
    "transform",
    "matrix(-1, 0, 0, 1, 0, 0)",
  );
  await page.goto("/profile");
  await page.getByRole("button", { name: "Urdu" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ur");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(
    page.getByRole("navigation", { name: "مرکزی رہنمائی" }).locator("a").nth(0),
  ).toHaveText("ہوم");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("html")).toHaveAttribute("lang", "ur");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.goto("/prescriptions/unavailable");
  await expect(page.locator(".page-header__back .pictogram")).toHaveCSS(
    "transform",
    "none",
  );
  await expect(page.locator("body")).toHaveCSS("text-align", "start");
  const documentMetrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(documentMetrics.scrollWidth).toBeLessThanOrEqual(
    documentMetrics.clientWidth,
  );
});

test("TEST-NAV-GEOMETRY: navigation order and geometry follow document direction", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-desktop");
  test.setTimeout(120_000);
  const viewports = [
    { width: 360, height: 640 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
  ];
  const routes = ["/", "/prescriptions", "/alarms", "/profile"];

  await mkdir(resolve("docs", "design", "phase4-1"), { recursive: true });
  await page.goto("/");
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    const routeGeometry: Array<
      Array<{
        width: number;
        height: number;
        x: number;
        y: number;
        iconWidth: number;
        iconHeight: number;
        labelFontSize: string;
        labelFontWeight: string;
      }>
    > = [];
    const barHeights: number[] = [];
    for (const route of routes) {
      await page.goto(route);
      const nav = page.locator(".bottom-navigation");
      const items = nav.locator("a");
      await expect(items).toHaveCount(4);
      await expect(items.nth(0)).toHaveText("ہوم");
      barHeights.push(
        await nav.evaluate((element) => element.getBoundingClientRect().height),
      );
      const geometry = await Promise.all(
        [0, 1, 2, 3].map(async (index) =>
          items.nth(index).evaluate((element) => {
            const rect = element.getBoundingClientRect();
            const icon = element.querySelector("svg");
            const label = element.querySelector("span");
            const labelStyle = label ? getComputedStyle(label) : null;
            return {
              width: rect.width,
              height: rect.height,
              x: rect.x,
              y: rect.y,
              iconWidth: icon?.getBoundingClientRect().width ?? 0,
              iconHeight: icon?.getBoundingClientRect().height ?? 0,
              labelFontSize: labelStyle?.fontSize ?? "",
              labelFontWeight: labelStyle?.fontWeight ?? "",
            };
          }),
        ),
      );
      if (viewport.width === 390 && route === "/") {
        console.info(
          `Urdu nav at ${viewport.width}px: ${JSON.stringify({ barHeight: barHeights.at(-1), tabs: geometry })}`,
        );
      }
      routeGeometry.push(geometry);
      expect(
        new Set(
          geometry.map(
            ({
              width,
              height,
              iconWidth,
              iconHeight,
              labelFontSize,
              labelFontWeight,
            }) =>
              `${width}:${height}:${iconWidth}:${iconHeight}:${labelFontSize}:${labelFontWeight}`,
          ),
        ).size,
      ).toBe(1);
      expect(geometry.every(({ height }) => height >= 48)).toBe(true);
      expect(geometry[0].x).toBeGreaterThan(geometry[3].x);
      const activeTab = nav.locator('[aria-current="page"]');
      await expect(activeTab).toHaveCount(1);
      const activeColors = await activeTab.evaluate((element) => ({
        text: getComputedStyle(element).color,
        surface: getComputedStyle(element).backgroundColor,
        indicator: getComputedStyle(element, "::before").backgroundColor,
        navigationSurface: getComputedStyle(element.closest("nav")!)
          .backgroundColor,
        transition: getComputedStyle(element).transitionProperty,
      }));
      expect(
        contrastRatio(activeColors.text, activeColors.surface),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(activeColors.indicator, activeColors.navigationSurface),
      ).toBeGreaterThanOrEqual(3);
      expect(
        activeColors.transition.split(",").map((value) => value.trim()),
      ).toEqual(["color", "background-color", "opacity"]);
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        textAlign: getComputedStyle(document.body).textAlign,
      }));
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
      expect(metrics.textAlign).toBe("start");
      if (testInfo.project.name === "chromium-desktop") {
        await page.screenshot({
          path: resolve(
            "docs",
            "design",
            "phase4-1",
            `navigation-ur-${viewport.width}x${viewport.height}-${route === "/" ? "home" : route.slice(1)}.png`,
          ),
          fullPage: false,
        });
      }
    }
    expect(routeGeometry.slice(1)).toEqual(
      Array.from({ length: routes.length - 1 }, () => routeGeometry[0]),
    );
    expect(new Set(barHeights).size).toBe(1);
  }

  await page.goto("/profile");
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    const routeGeometry: Array<
      Array<{
        width: number;
        height: number;
        x: number;
        y: number;
        iconWidth: number;
        iconHeight: number;
        labelFontSize: string;
        labelFontWeight: string;
      }>
    > = [];
    const barHeights: number[] = [];
    for (const route of routes) {
      await page.goto(route);
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      const nav = page.locator(".bottom-navigation");
      const items = nav.locator("a");
      await expect(items.nth(0)).toHaveText("Home");
      barHeights.push(
        await nav.evaluate((element) => element.getBoundingClientRect().height),
      );
      const geometry = await Promise.all(
        [0, 1, 2, 3].map(async (index) =>
          items.nth(index).evaluate((element) => {
            const rect = element.getBoundingClientRect();
            const icon = element.querySelector("svg");
            const label = element.querySelector("span");
            const labelStyle = label ? getComputedStyle(label) : null;
            return {
              width: rect.width,
              height: rect.height,
              x: rect.x,
              y: rect.y,
              iconWidth: icon?.getBoundingClientRect().width ?? 0,
              iconHeight: icon?.getBoundingClientRect().height ?? 0,
              labelFontSize: labelStyle?.fontSize ?? "",
              labelFontWeight: labelStyle?.fontWeight ?? "",
            };
          }),
        ),
      );
      if (viewport.width === 390 && route === "/") {
        console.info(
          `English nav at ${viewport.width}px: ${JSON.stringify({ barHeight: barHeights.at(-1), tabs: geometry })}`,
        );
      }
      routeGeometry.push(geometry);
      expect(
        new Set(
          geometry.map(
            ({
              width,
              height,
              iconWidth,
              iconHeight,
              labelFontSize,
              labelFontWeight,
            }) =>
              `${width}:${height}:${iconWidth}:${iconHeight}:${labelFontSize}:${labelFontWeight}`,
          ),
        ).size,
      ).toBe(1);
      expect(geometry.every(({ height }) => height >= 48)).toBe(true);
      expect(geometry[0].x).toBeLessThan(geometry[3].x);
      const activeTab = nav.locator('[aria-current="page"]');
      await expect(activeTab).toHaveCount(1);
      const activeColors = await activeTab.evaluate((element) => ({
        text: getComputedStyle(element).color,
        surface: getComputedStyle(element).backgroundColor,
        indicator: getComputedStyle(element, "::before").backgroundColor,
        navigationSurface: getComputedStyle(element.closest("nav")!)
          .backgroundColor,
        transition: getComputedStyle(element).transitionProperty,
      }));
      expect(
        contrastRatio(activeColors.text, activeColors.surface),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(activeColors.indicator, activeColors.navigationSurface),
      ).toBeGreaterThanOrEqual(3);
      expect(
        activeColors.transition.split(",").map((value) => value.trim()),
      ).toEqual(["color", "background-color", "opacity"]);
      const documentMetrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(documentMetrics.scrollWidth).toBeLessThanOrEqual(
        documentMetrics.clientWidth,
      );
      expect(
        await page
          .locator("body")
          .evaluate((body) => getComputedStyle(body).textAlign),
      ).toBe("start");
      await page.screenshot({
        path: resolve(
          "docs",
          "design",
          "phase4-1",
          `navigation-en-${viewport.width}x${viewport.height}-${route === "/" ? "home" : route.slice(1)}.png`,
        ),
        fullPage: false,
      });
    }
    expect(routeGeometry.slice(1)).toEqual(
      Array.from({ length: routes.length - 1 }, () => routeGeometry[0]),
    );
    expect(new Set(barHeights).size).toBe(1);
  }

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const item of await page.locator(".bottom-navigation__item").all()) {
    await expect(item).toHaveCSS("transition-property", "none");
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
});

test("TEST-NAV-CLS: the navigation active state has zero cumulative layout shift", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-desktop");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const target = window as Window & { __navigationCls?: number };
    target.__navigationCls = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
          sources?: Array<{ node: Node | null }>;
        };
        const affectsNavigation = shift.sources?.some(
          ({ node }) =>
            node instanceof Element && node.closest(".bottom-navigation"),
        );
        if (!shift.hadRecentInput && affectsNavigation) {
          target.__navigationCls = (target.__navigationCls ?? 0) + shift.value;
        }
      }
    }).observe({ type: "layout-shift", buffered: true });
  });

  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => {
    (window as Window & { __navigationCls?: number }).__navigationCls = 0;
  });
  const navigation = page.getByRole("navigation", { name: "مرکزی رہنمائی" });
  for (const [label, route] of [
    ["نسخے", "/prescriptions"],
    ["الارم", "/alarms"],
    ["پروفائل", "/profile"],
    ["ہوم", "/"],
  ]) {
    await page
      .getByRole("navigation", { name: "مرکزی رہنمائی" })
      .getByRole("link", { name: label })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`${route.replaceAll("/", "\\/")}$`),
    );
    await expect(navigation.getByRole("link", { name: label })).toHaveAttribute(
      "aria-current",
      "page",
    );
  }
  const cls = await page.evaluate(
    () => (window as Window & { __navigationCls?: number }).__navigationCls,
  );
  expect(cls).toBe(0);
  console.info(`Bottom-navigation route CLS: ${cls}`);
});

test("TEST-FR-12-VOICE-CHECK/TEST-FR-08-ALARM-CHECK/TEST-ALARM-NO-WRITE: cards and test ring work without persistence", async ({
  page,
}, testInfo) => {
  await page.clock.install({ time: new Date("2026-03-16T03:00:00.000Z") });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/profile");
  await expect(
    page.getByRole("button", { name: "ترتیبات محفوظ کریں" }),
  ).toBeEnabled({ timeout: 15_000 });
  const voiceCheckHeading = page.getByRole("heading", {
    name: "آواز کی جانچ",
  });
  const alarmCheckHeading = page.getByRole("heading", {
    name: "الارم کی جانچ",
  });
  await expect(voiceCheckHeading).toBeVisible();
  await expect(alarmCheckHeading).toBeVisible();
  if (testInfo.project.name === "chromium-desktop") {
    await mkdir(resolve("docs", "design", "phase4-1"), { recursive: true });
    await voiceCheckHeading.evaluate((element) => {
      window.scrollTo(
        0,
        element.getBoundingClientRect().top + window.scrollY - 100,
      );
    });
    await page.screenshot({
      path: resolve(
        "docs",
        "design",
        "phase4-1",
        "voice-check-profile-390x844.png",
      ),
      fullPage: false,
    });
    await alarmCheckHeading.evaluate((element) => {
      window.scrollTo(
        0,
        element.getBoundingClientRect().top + window.scrollY - 100,
      );
    });
    await page.screenshot({
      path: resolve(
        "docs",
        "design",
        "phase4-1",
        "alarm-check-profile-390x844.png",
      ),
      fullPage: false,
    });
  }
  const countAlarmRecords = () =>
    page.evaluate(
      () =>
        new Promise<{ alarms: number; logs: number }>((resolve, reject) => {
          const request = indexedDB.open("rehbar-e-sehat");
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            const database = request.result;
            const transaction = database.transaction(
              ["alarm", "alarm_log"],
              "readonly",
            );
            const alarms = transaction.objectStore("alarm").count();
            const logs = transaction.objectStore("alarm_log").count();
            transaction.oncomplete = () => {
              database.close();
              resolve({ alarms: alarms.result, logs: logs.result });
            };
            transaction.onerror = () => reject(transaction.error);
          };
        }),
    );
  const before = await countAlarmRecords();

  await page.getByRole("button", { name: "آزمائشی الارم (10 سیکنڈ)" }).click();
  await expect(
    page.getByText("آزمائشی الارم 10 سیکنڈ میں کھلے گا۔"),
  ).toBeVisible();
  await page.clock.runFor(10_000);
  await expect(page).toHaveURL(/\/alarms\/ring\?test=1$/);
  await expect(
    page.getByText(
      "یہ صرف آزمائشی الارم ہے؛ کوئی الارم یا خوراکی ریکارڈ محفوظ نہیں ہوگا۔",
    ),
  ).toBeVisible();
  if (testInfo.project.name === "chromium-desktop") {
    await page.screenshot({
      path: resolve(
        "docs",
        "design",
        "phase4-1",
        "test-alarm-ring-390x844.png",
      ),
      fullPage: false,
    });
  }

  expect(await countAlarmRecords()).toEqual(before);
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
