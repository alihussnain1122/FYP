import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const sourceRoot = path.resolve("src");
const allowedFile = path.resolve("src/lib/review/confirm-schedule.ts");
const forbiddenPatterns = [
  /MedicationAlarm\.createAlarm\s*\(/,
  /\.createFromConfirmedPrescription\s*\(/,
];

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const resolved = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await sourceFiles(resolved)));
    else if (/\.[cm]?[jt]sx?$/.test(entry.name)) files.push(resolved);
  }
  return files;
}

const violations = [];
for (const file of await sourceFiles(sourceRoot)) {
  const content = await readFile(file, "utf8");
  if (
    file !== allowedFile &&
    forbiddenPatterns.some((pattern) => pattern.test(content))
  ) {
    violations.push(path.relative(process.cwd(), file));
  }
}

if (violations.length > 0) {
  console.error(
    `Alarm creation must stay inside the confirmation flow:\n${violations.join("\n")}`,
  );
  process.exitCode = 1;
} else {
  console.log("Alarm creation is restricted to the confirmation flow.");
}
