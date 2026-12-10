import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { validateMedicalSeeds } from "../src/server/safety/seed-validation.mjs";

const referencePath = resolve("src/data/medicine-reference.seed.json");
const interactionsPath = resolve("src/data/interaction-rules.seed.json");

const [referenceText, interactionText] = await Promise.all([
  readFile(referencePath, "utf8"),
  readFile(interactionsPath, "utf8"),
]);

validateMedicalSeeds(JSON.parse(referenceText), JSON.parse(interactionText));
console.info(
  "Medical seed metadata, entries, duplicates, and references are valid.",
);
