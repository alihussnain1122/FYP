import interactionSeed from "@/data/interaction-rules.seed.json";
import plausibilitySeed from "@/data/generic-plausibility-rules.seed.json";
import referenceSeed from "@/data/medicine-reference.seed.json";
import { parseSafetyData } from "./safety-checker";
import { validateMedicalSeeds } from "./seed-validation.mjs";

validateMedicalSeeds(referenceSeed, interactionSeed);

export const safetyData = parseSafetyData(
  { status: referenceSeed.status, entries: referenceSeed.entries },
  { status: interactionSeed.status, entries: interactionSeed.entries },
  plausibilitySeed,
);
