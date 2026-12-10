import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("TEST-NFR-03-LOCAL-USABILITY: mode is opt-in, local-only, and exports screen events", async ({
  page,
}) => {
  const externalRequests: string[] = [];
  await page.goto("/profile");
  const origin = new URL(page.url()).origin;
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== origin) {
      externalRequests.push(request.url());
    }
  });
  const toggle = page.getByRole("checkbox", {
    name: "مقامی جانچ کی ریکارڈنگ شروع کریں",
  });
  await expect(toggle).not.toBeChecked();
  await toggle.check();

  await page.goto("/");
  await page.goto("/profile");
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "جانچ کے واقعات برآمد کریں" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("rehbar-usability-events.json");
  const downloadPath = await download.path();
  if (!downloadPath) throw new Error("The usability export was not saved.");
  const exported = JSON.parse(await readFile(downloadPath, "utf8")) as {
    events: Array<Record<string, unknown>>;
  };
  expect(exported.events.some((event) => event.screen === "home")).toBe(true);
  expect(JSON.stringify(exported)).not.toMatch(
    /medicine|prescription|chat text/i,
  );
  expect(externalRequests).toEqual([]);

  await toggle.uncheck();
  await expect(toggle).not.toBeChecked();
});
