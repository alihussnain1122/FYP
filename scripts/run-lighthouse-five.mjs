import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const root = process.cwd();
const target = process.argv[2] ?? process.env.LIGHTHOUSE_URL;
const runCount = 5;

if (!target) {
  throw new Error(
    "Provide a deployed HTTPS URL as an argument or set LIGHTHOUSE_URL.",
  );
}

const url = new URL(target);
if (url.protocol !== "https:") {
  throw new Error("Five-run Lighthouse audits require a deployed HTTPS URL.");
}

const lighthouseCli = join(
  root,
  "node_modules",
  "lighthouse",
  "cli",
  "index.js",
);
const temporaryDirectory = join(root, ".next", "lighthouse-five-run");
mkdirSync(temporaryDirectory, { recursive: true });

function runAudit(reportPath) {
  const args = [
    lighthouseCli,
    url.href,
    "--preset=perf",
    "--form-factor=mobile",
    "--only-categories=performance,accessibility,best-practices",
    "--screenEmulation.mobile",
    "--screenEmulation.width=360",
    "--screenEmulation.height=640",
    "--screenEmulation.deviceScaleFactor=2",
    "--throttling-method=simulate",
    "--output=json",
    `--output-path=${reportPath}`,
    "--chrome-flags=--headless --no-sandbox",
  ];

  return new Promise((resolve, reject) => {
    const processHandle = spawn(process.execPath, args, {
      env: {
        ...process.env,
        CHROME_PATH: chromium.executablePath(),
      },
      stdio: "inherit",
    });

    processHandle.on("error", reject);
    processHandle.on("exit", (code) => {
      if (code === 0) resolve();
      else
        reject(new Error(`Lighthouse exited with code ${code ?? "unknown"}.`));
    });
  });
}

function categoryScore(report, category) {
  const score = report.categories[category]?.score;
  return score === null || score === undefined ? null : score * 100;
}

function metric(report, auditId) {
  return report.audits[auditId]?.numericValue ?? null;
}

function scriptTransferBytes(report) {
  const items = report.audits["resource-summary"]?.details?.items ?? [];
  return (
    items.find((item) => item.resourceType === "script")?.transferSize ?? null
  );
}

function median(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

const runs = [];
for (let index = 1; index <= runCount; index += 1) {
  const reportPath = join(temporaryDirectory, `run-${index}.json`);
  rmSync(reportPath, { force: true });
  await runAudit(reportPath);
  const report = JSON.parse(readFileSync(reportPath, "utf8"));
  const bootupItems = report.audits["bootup-time"]?.details?.items ?? [];
  const longTaskItems = report.audits["long-tasks"]?.details?.items ?? [];
  runs.push({
    run: index,
    performance: categoryScore(report, "performance"),
    accessibility: categoryScore(report, "accessibility"),
    bestPractices: categoryScore(report, "best-practices"),
    lcpMs: metric(report, "largest-contentful-paint"),
    tbtMs: metric(report, "total-blocking-time"),
    scriptTransferBytes: scriptTransferBytes(report),
    longTasks: longTaskItems.slice(0, 5),
    bootupCostliestScripts: bootupItems
      .sort((left, right) => (right.scripting ?? 0) - (left.scripting ?? 0))
      .slice(0, 5),
  });
  rmSync(reportPath, { force: true });
}

const medianResults = Object.fromEntries(
  [
    "performance",
    "accessibility",
    "bestPractices",
    "lcpMs",
    "tbtMs",
    "scriptTransferBytes",
  ].map((key) => [key, median(runs.map((run) => run[key]))]),
);
const summary = {
  url: url.href,
  runCount,
  median: medianResults,
  runs,
};
const summaryPath = join(
  root,
  "docs",
  "testing",
  "phase2-lighthouse-five-run.json",
);
writeFileSync(summaryPath, `${JSON.stringify(summary, null, 2)}\n`);

console.table(runs);
console.log("Five-run medians:", medianResults);
console.log(`Detailed results: ${summaryPath}`);

if (
  medianResults.performance < 90 ||
  medianResults.accessibility < 95 ||
  medianResults.bestPractices < 95
) {
  console.log(
    "Target not met. See each run's longTasks and bootupCostliestScripts for attribution.",
  );
}
