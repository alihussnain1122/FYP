import { normalizeMedicineName } from "@/server/voting/prediction-comparator";
import { normalizeEasternArabicDigits } from "@/lib/locale/digits";
import type { RawBoxRead } from "@/server/providers/types";

export interface SavedMedicineMatch {
  item_id: string;
  brand_name: string;
  strength: string | null;
}

export interface BoxVerificationResult {
  match_status:
    "match" | "strength_mismatch" | "not_in_prescription" | "unreadable";
  expiry_status: "valid" | "expiring_soon" | "expired" | "unreadable";
  matched_item_id: string | null;
  brand_name: string | null;
  strength: string | null;
  expiry_date: string | null;
}

function expiryStatus(
  value: string | null,
  now: number,
): BoxVerificationResult["expiry_status"] {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "unreadable";
  const expiry = new Date(`${value}T00:00:00.000Z`);
  if (
    Number.isNaN(expiry.getTime()) ||
    expiry.toISOString().slice(0, 10) !== value
  ) {
    return "unreadable";
  }
  const today = new Date(now);
  const todayUtc = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate(),
  );
  const expiryUtc = expiry.getTime();
  if (expiryUtc < todayUtc) return "expired";
  if (expiryUtc <= todayUtc + 30 * 24 * 60 * 60 * 1000) {
    return "expiring_soon";
  }
  return "valid";
}

export function verifyBoxRead(
  reading: RawBoxRead,
  medicines: readonly SavedMedicineMatch[],
  now = Date.now(),
): BoxVerificationResult {
  const base = {
    brand_name: reading.brand_name,
    strength: reading.strength,
    expiry_date: reading.expiry_date,
  };
  if (
    !reading.readable ||
    !reading.brand_name?.trim() ||
    !reading.expiry_date ||
    expiryStatus(reading.expiry_date, now) === "unreadable"
  ) {
    return {
      ...base,
      match_status: "unreadable",
      expiry_status: "unreadable",
      matched_item_id: null,
    };
  }

  const normalizedBrand = normalizeMedicineName(reading.brand_name);
  const match = medicines.find(
    (medicine) =>
      normalizeMedicineName(medicine.brand_name) === normalizedBrand,
  );
  const currentExpiryStatus = expiryStatus(reading.expiry_date, now);
  if (!match) {
    return {
      ...base,
      match_status: "not_in_prescription",
      expiry_status: currentExpiryStatus,
      matched_item_id: null,
    };
  }

  const normalizedStrength = reading.strength
    ? normalizeEasternArabicDigits(reading.strength.trim()).toLocaleLowerCase(
        "en",
      )
    : undefined;
  const expectedStrength = match.strength
    ? normalizeEasternArabicDigits(match.strength.trim()).toLocaleLowerCase(
        "en",
      )
    : match.strength;
  const strengthsMatch =
    normalizedStrength !== undefined &&
    normalizedStrength.length > 0 &&
    expectedStrength !== null &&
    expectedStrength !== undefined &&
    normalizedStrength === expectedStrength;
  return {
    ...base,
    match_status: strengthsMatch ? "match" : "strength_mismatch",
    expiry_status: currentExpiryStatus,
    matched_item_id: match.item_id,
  };
}
