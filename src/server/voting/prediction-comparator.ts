import type {
  RawExtraction,
  RawMedicine,
  VotedExtraction,
  VotedMedicine,
} from "../extraction/types";

const outputFields = [
  "brand_name",
  "salt",
  "strength",
  "quantity",
  "frequency",
  "food_timing",
  "duration_days",
] as const satisfies readonly (keyof RawMedicine)[];

const majorityVotedFields = [
  "quantity",
  "frequency",
  "food_timing",
] as const satisfies readonly (keyof RawMedicine)[];

type OutputField = (typeof outputFields)[number];
type MajorityVotedField = (typeof majorityVotedFields)[number];
type FieldValue = RawMedicine[OutputField];

const easternArabicDigits: Record<string, string> = {
  "٠": "0",
  "١": "1",
  "٢": "2",
  "٣": "3",
  "٤": "4",
  "٥": "5",
  "٦": "6",
  "٧": "7",
  "٨": "8",
  "٩": "9",
  "۰": "0",
  "۱": "1",
  "۲": "2",
  "۳": "3",
  "۴": "4",
  "۵": "5",
  "۶": "6",
  "۷": "7",
  "۸": "8",
  "۹": "9",
};

const dosageFormWords = new Set([
  "tablet",
  "tablets",
  "tab",
  "capsule",
  "capsules",
  "cap",
  "syrup",
  "drop",
  "drops",
  "injection",
  "ointment",
  "cream",
]);

export function normalizeEasternArabicDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (digit) => easternArabicDigits[digit]);
}

export function normalizeMedicineName(value: string): string {
  return normalizeEasternArabicDigits(value)
    .normalize("NFKC")
    .toLocaleLowerCase("en")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((part) => part.length > 0 && !dosageFormWords.has(part))
    .join(" ");
}

function editDistance(left: string, right: string): number {
  const previous = Array.from(
    { length: right.length + 1 },
    (_, index) => index,
  );
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    let diagonal = previous[0];
    previous[0] = leftIndex;
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const above = previous[rightIndex];
      previous[rightIndex] = Math.min(
        previous[rightIndex] + 1,
        previous[rightIndex - 1] + 1,
        diagonal + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1),
      );
      diagonal = above;
    }
  }
  return previous[right.length];
}

function matchScore(left: string, right: string): number | null {
  if (!left || !right) return null;
  if (left === right) return 0;
  if (left.startsWith(right) || right.startsWith(left)) return 1;
  const distance = editDistance(left, right);
  return distance <= 2 ? distance + 1 : null;
}

interface Occurrence {
  runIndex: number;
  medicine: RawMedicine;
  normalizedName: string;
  sortKey: string;
}

interface MedicineGroup {
  occurrences: Occurrence[];
}

function stableMedicineKey(medicine: RawMedicine): string {
  return outputFields
    .map((field) => {
      const value = medicine[field];
      return value === null ? "" : normalizeEasternArabicDigits(String(value));
    })
    .join("\u0000");
}

function groupOccurrences(runs: readonly RawExtraction[]): MedicineGroup[] {
  const occurrences = runs
    .flatMap((run, runIndex) =>
      run.medicines.map((medicine) => ({
        runIndex,
        medicine,
        normalizedName: normalizeMedicineName(medicine.brand_name),
        sortKey: stableMedicineKey(medicine),
      })),
    )
    .sort(
      (left, right) =>
        left.normalizedName.localeCompare(right.normalizedName) ||
        left.sortKey.localeCompare(right.sortKey) ||
        left.runIndex - right.runIndex,
    );

  const groups: MedicineGroup[] = [];
  for (const occurrence of occurrences) {
    const candidates = groups
      .map((group) => {
        if (
          group.occurrences.some(
            (item) => item.runIndex === occurrence.runIndex,
          )
        ) {
          return null;
        }
        const score = Math.min(
          ...group.occurrences.map(
            (item) =>
              matchScore(item.normalizedName, occurrence.normalizedName) ??
              Number.POSITIVE_INFINITY,
          ),
        );
        return Number.isFinite(score) ? { group, score } : null;
      })
      .filter(
        (candidate): candidate is { group: MedicineGroup; score: number } =>
          candidate !== null,
      )
      .sort((left, right) => left.score - right.score);

    if (candidates.length > 0) {
      candidates[0].group.occurrences.push(occurrence);
    } else {
      groups.push({ occurrences: [occurrence] });
    }
  }
  return groups.sort((left, right) => {
    const leftKey = left.occurrences
      .map((item) => `${item.normalizedName}\u0000${item.sortKey}`)
      .sort()[0];
    const rightKey = right.occurrences
      .map((item) => `${item.normalizedName}\u0000${item.sortKey}`)
      .sort()[0];
    return leftKey.localeCompare(rightKey);
  });
}

function canonicalValue(value: FieldValue): string | number | null {
  if (typeof value === "string") {
    return normalizeEasternArabicDigits(value).normalize("NFC").trim();
  }
  return value;
}

interface Vote<T extends FieldValue> {
  value: T;
  winningCount: number;
  unanimous: boolean;
}

function voteField<T extends FieldValue>(
  occurrences: readonly Occurrence[],
  field: MajorityVotedField,
  runCount: number,
): Vote<T> | null {
  const votes = new Map<string, { count: number; values: T[] }>();
  for (const occurrence of occurrences) {
    const value = occurrence.medicine[field] as T;
    if (value === null) continue;
    const key = JSON.stringify(canonicalValue(value));
    const entry = votes.get(key) ?? { count: 0, values: [] };
    entry.count += 1;
    entry.values.push(value);
    votes.set(key, entry);
  }

  const ranked = [...votes.entries()].sort(
    ([leftKey, left], [rightKey, right]) =>
      right.count - left.count || leftKey.localeCompare(rightKey),
  );
  const winner = ranked[0];
  if (!winner || winner[1].count <= runCount / 2) return null;

  const representative = [...winner[1].values].sort((left, right) =>
    String(left).localeCompare(String(right)),
  )[0];
  return {
    value: representative,
    winningCount: winner[1].count,
    unanimous:
      winner[1].count === runCount &&
      occurrences.length === runCount &&
      occurrences.every((item) => item.medicine[field] !== null),
  };
}

function representativeField<T extends FieldValue>(
  occurrences: readonly Occurrence[],
  field: OutputField,
  runCount: number,
): Vote<T> | null {
  const values = occurrences.map(
    (occurrence) => occurrence.medicine[field] as T,
  );
  if (values.length === 0) return null;
  const sortedValues = [...values].sort((left, right) =>
    String(left).localeCompare(String(right)),
  );
  const firstKey = JSON.stringify(canonicalValue(sortedValues[0]));
  const unanimous =
    values.length === runCount &&
    values.every((value) => JSON.stringify(canonicalValue(value)) === firstKey);
  return {
    value: sortedValues[0],
    winningCount: unanimous ? runCount : 0,
    unanimous,
  };
}

function preserveUnanimousField<T extends FieldValue>(
  occurrences: readonly Occurrence[],
  field: OutputField,
  runCount: number,
): Vote<T> | null {
  const vote = representativeField<T>(occurrences, field, runCount);
  return vote?.unanimous && vote.value !== null ? vote : null;
}

function aggregateGroup(
  group: MedicineGroup,
  runCount: number,
): { item: VotedMedicine; agreedVotes: number } {
  const brandName = preserveUnanimousField<string>(
    group.occurrences,
    "brand_name",
    runCount,
  );
  const salt = preserveUnanimousField<string | null>(
    group.occurrences,
    "salt",
    runCount,
  );
  const strength = preserveUnanimousField<string | null>(
    group.occurrences,
    "strength",
    runCount,
  );
  const quantity = voteField<string | null>(
    group.occurrences,
    "quantity",
    runCount,
  );
  const frequency = voteField<string | null>(
    group.occurrences,
    "frequency",
    runCount,
  );
  const foodTiming = voteField<RawMedicine["food_timing"]>(
    group.occurrences,
    "food_timing",
    runCount,
  );
  const durationDays = preserveUnanimousField<number | null>(
    group.occurrences,
    "duration_days",
    runCount,
  );
  const fieldConfidence: VotedMedicine["field_confidence"] = {
    brand_name: brandName?.unanimous ? "high" : "low",
    salt: salt?.unanimous ? "high" : "low",
    strength: strength?.unanimous ? "high" : "low",
    quantity: quantity?.unanimous ? "high" : "low",
    frequency: frequency?.unanimous ? "high" : "low",
    food_timing: foodTiming?.unanimous ? "high" : "low",
    duration_days: durationDays?.unanimous ? "high" : "low",
  };
  const agreedVotes = [quantity, frequency, foodTiming].reduce(
    (total, vote) => total + (vote?.winningCount ?? 0),
    0,
  );
  const hasLowConfidence = Object.values(fieldConfidence).some(
    (confidence) => confidence === "low",
  );

  return {
    item: {
      brand_name: brandName?.value ?? null,
      salt: salt?.value ?? null,
      strength: strength?.value ?? null,
      quantity: quantity?.value ?? null,
      frequency: frequency?.value ?? null,
      food_timing: foodTiming?.value ?? null,
      duration_days: durationDays?.value ?? null,
      confidence: hasLowConfidence ? "low" : "high",
      field_confidence: fieldConfidence,
    },
    agreedVotes,
  };
}

export class PredictionComparator {
  compare(runs: readonly RawExtraction[]): VotedExtraction {
    if (runs.length < 2) {
      throw new Error("PredictionComparator requires at least two valid runs.");
    }

    const groups = groupOccurrences(runs).filter((group) => {
      const seenRuns = new Set(group.occurrences.map((item) => item.runIndex))
        .size;
      return runs.length < 3 || seenRuns >= runs.length / 2;
    });

    const aggregated = groups.map((group) =>
      aggregateGroup(group, runs.length),
    );
    const possibleVotes =
      groups.length * majorityVotedFields.length * runs.length;
    const agreementRatio =
      possibleVotes === 0
        ? 0
        : aggregated.reduce((total, item) => total + item.agreedVotes, 0) /
          possibleVotes;
    const confidenceValues = runs.flatMap((run) =>
      run.medicines.map((medicine) => medicine.confidence),
    );
    const meanConfidence =
      confidenceValues.length === 0
        ? 0
        : confidenceValues.reduce((total, value) => total + value, 0) /
          confidenceValues.length;
    const overallConfidence = Math.max(
      0,
      Math.min(1, meanConfidence * agreementRatio),
    );
    const items = aggregated.map((entry) => entry.item);

    return {
      items,
      overall_confidence: overallConfidence,
      has_low_conf_fields: items.some((item) => item.confidence === "low"),
    };
  }
}
