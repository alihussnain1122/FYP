import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { validateMedicalSeeds } from "../src/server/safety/seed-validation.mjs";

const [
  referenceText,
  interactionText,
  checker,
  reviewUi,
  urMessages,
  enMessages,
] = await Promise.all([
  readFile(resolve("src/data/medicine-reference.seed.json"), "utf8"),
  readFile(resolve("src/data/interaction-rules.seed.json"), "utf8"),
  readFile(resolve("src/server/safety/safety-checker.ts"), "utf8"),
  readFile(
    resolve("src/app/review/[prescriptionId]/review-client.tsx"),
    "utf8",
  ),
  readFile(resolve("src/lib/i18n/ur.json"), "utf8"),
  readFile(resolve("src/lib/i18n/en.json"), "utf8"),
]);
const reference = JSON.parse(referenceText);
const interactions = JSON.parse(interactionText);
validateMedicalSeeds(reference, interactions);

const hasUnreviewedData =
  reference.status !== "reviewed" || interactions.status !== "reviewed";
if (hasUnreviewedData) {
  const safeResultEnabled =
    checker.includes('status: "not_checked"') &&
    reviewUi.includes("messages.safetyNotChecked");
  const bilingualNoticeEnabled =
    urMessages.includes('"safetyNotChecked"') &&
    enMessages.includes('"safetyNotChecked"');
  const demoNoticeEnabled =
    reviewUi.includes("messages.demonstrationData") &&
    urMessages.includes('"demonstrationData"') &&
    enMessages.includes('"demonstrationData"');

  if (!safeResultEnabled || !bilingualNoticeEnabled || !demoNoticeEnabled) {
    throw new Error(
      "Unreviewed medical seed data requires the not_checked and demonstration notices to remain active.",
    );
  }
}

console.info(
  hasUnreviewedData
    ? "Unreviewed medical seeds are guarded by not_checked and demonstration notices."
    : "Reviewed medical seeds satisfy the production build policy.",
);
