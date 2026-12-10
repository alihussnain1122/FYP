function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalize(value) {
  return value.trim().normalize("NFKC").toLocaleLowerCase("en");
}

function validateMetadata(seed, name) {
  if (
    !isRecord(seed) ||
    (seed.status !== "pending_clinical_review" && seed.status !== "reviewed") ||
    typeof seed.source !== "string" ||
    seed.source.trim().length === 0 ||
    !("reviewed_by" in seed) ||
    !("reviewed_on" in seed) ||
    !Array.isArray(seed.entries)
  ) {
    throw new Error(`${name} seed is missing required review metadata.`);
  }

  if (seed.status === "reviewed") {
    if (
      typeof seed.reviewed_by !== "string" ||
      seed.reviewed_by.trim().length === 0 ||
      typeof seed.reviewed_on !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(seed.reviewed_on) ||
      Number.isNaN(Date.parse(`${seed.reviewed_on}T00:00:00Z`))
    ) {
      throw new Error(`${name} reviewed seed needs reviewer and review date.`);
    }
  } else if (seed.reviewed_by !== null || seed.reviewed_on !== null) {
    throw new Error(
      `${name} pending seed must not claim clinical review or a review date.`,
    );
  }
}

export function validateMedicalSeeds(reference, interactions) {
  validateMetadata(reference, "Medicine reference");
  validateMetadata(interactions, "Interaction rule");

  const brands = new Set();
  const ingredients = new Set();
  for (const [index, entry] of reference.entries.entries()) {
    if (
      !isRecord(entry) ||
      typeof entry.brand_name !== "string" ||
      entry.brand_name.trim() === "" ||
      typeof entry.active_ingredient !== "string" ||
      entry.active_ingredient.trim() === "" ||
      (entry.strength !== null && typeof entry.strength !== "string")
    ) {
      throw new Error(`Medicine reference entry ${index + 1} is invalid.`);
    }
    const brand = normalize(entry.brand_name);
    if (brands.has(brand)) {
      throw new Error(`Duplicate medicine brand name: ${entry.brand_name}.`);
    }
    brands.add(brand);
    ingredients.add(normalize(entry.active_ingredient));
  }

  const interactionPairs = new Set();
  for (const [index, entry] of interactions.entries.entries()) {
    if (
      !isRecord(entry) ||
      typeof entry.ingredient_a !== "string" ||
      entry.ingredient_a.trim() === "" ||
      typeof entry.ingredient_b !== "string" ||
      entry.ingredient_b.trim() === "" ||
      !["low", "medium", "high"].includes(entry.severity) ||
      typeof entry.message_ur !== "string" ||
      entry.message_ur.trim() === "" ||
      typeof entry.message_en !== "string" ||
      entry.message_en.trim() === ""
    ) {
      throw new Error(`Interaction rule entry ${index + 1} is invalid.`);
    }

    const ingredientA = normalize(entry.ingredient_a);
    const ingredientB = normalize(entry.ingredient_b);
    if (!ingredients.has(ingredientA) || !ingredients.has(ingredientB)) {
      throw new Error(
        `Interaction rule entry ${index + 1} references an unknown ingredient.`,
      );
    }
    const pair = [ingredientA, ingredientB].sort().join("|");
    if (interactionPairs.has(pair)) {
      throw new Error(
        `Duplicate interaction rule for ${entry.ingredient_a} and ${entry.ingredient_b}.`,
      );
    }
    interactionPairs.add(pair);
  }
}
