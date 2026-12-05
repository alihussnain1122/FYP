import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const root = process.cwd();
const outputDirectory = join(root, "docs", "testing");
mkdirSync(outputDirectory, { recursive: true });

const lighthouseCli = join(
  root,
  "node_modules",
  "lighthouse",
  "cli",
  "index.js",
);
const reportPath = join(outputDirectory, "lighthouse-mobile.html");
const args = [
  lighthouseCli,
  "http://127.0.0.1:3000",
  "--preset=perf",
  "--form-factor=mobile",
  "--only-categories=performance,accessibility,best-practices",
  "--screenEmulation.mobile",
  "--screenEmulation.width=360",
  "--screenEmulation.height=640",
  "--screenEmulation.deviceScaleFactor=2",
  "--throttling-method=simulate",
  "--output=html",
  `--output-path=${reportPath}`,
  "--chrome-flags=--headless --no-sandbox",
];
const processHandle = spawn(process.execPath, args, {
  env: {
    ...process.env,
    CHROME_PATH: chromium.executablePath(),
  },
  stdio: "inherit",
});

processHandle.on("error", (error) => {
  console.error("Could not start Lighthouse.", error);
  process.exitCode = 1;
});
processHandle.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
