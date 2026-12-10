import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { resolve } from "node:path";

const buildId = resolve(".next", "BUILD_ID");
if (!existsSync(buildId)) {
  throw new Error("Run npm run build before the production PWA test.");
}

const baseURL = "http://127.0.0.1:3107";
const server = spawn(
  process.execPath,
  [
    resolve("node_modules", "next", "dist", "bin", "next"),
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    "3107",
  ],
  { stdio: "inherit" },
);

try {
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (server.exitCode !== null) {
      throw new Error(`Production server exited with code ${server.exitCode}.`);
    }
    try {
      const response = await fetch(baseURL);
      ready = response.ok;
      if (ready) break;
    } catch {
      await delay(500);
    }
  }
  if (!ready) {
    throw new Error(
      "Production server did not become ready within 30 seconds.",
    );
  }

  const result = await new Promise((resolveResult, rejectResult) => {
    const runner = spawn(
      process.execPath,
      [
        resolve("node_modules", "@playwright", "test", "cli.js"),
        "test",
        "tests/e2e/pwa-production.spec.ts",
        "tests/e2e/phase3-review-alarms.spec.ts",
        "--project=chromium-desktop",
        "--project=chromium-mobile",
        "--project=webkit-desktop",
        "--project=webkit-mobile",
        "--workers=1",
      ],
      {
        stdio: "inherit",
        env: {
          ...process.env,
          PLAYWRIGHT_BASE_URL: baseURL,
          PLAYWRIGHT_PRODUCTION_PWA: "1",
        },
      },
    );
    runner.once("error", rejectResult);
    runner.once("exit", (code) => resolveResult(code ?? 1));
  });

  if (result !== 0) process.exitCode = result;
} finally {
  server.kill();
}
