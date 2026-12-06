import interactionSeed from "@/data/interaction-rules.seed.json";
import plausibilitySeed from "@/data/generic-plausibility-rules.seed.json";
import referenceSeed from "@/data/medicine-reference.seed.json";
import { parseSafetyData } from "./safety-checker";

export const safetyData = parseSafetyData(
  referenceSeed,
  interactionSeed,
  plausibilitySeed,
);
