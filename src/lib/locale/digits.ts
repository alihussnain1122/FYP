const easternArabicDigits = "٠١٢٣٤٥٦٧٨٩";
const persianDigits = "۰۱۲۳۴۵۶۷۸۹";

export function formatNumerals(
  value: string | number,
  style: "western" | "eastern",
): string {
  const text = String(value);
  if (style === "western") return normalizeEasternArabicDigits(text);
  return normalizeEasternArabicDigits(text).replace(
    /\d/g,
    (digit) => easternArabicDigits[Number(digit)],
  );
}

export function normalizeEasternArabicDigits(value: string): string {
  return [...value]
    .map((character) => {
      const easternIndex = easternArabicDigits.indexOf(character);
      if (easternIndex >= 0) return String(easternIndex);
      const persianIndex = persianDigits.indexOf(character);
      return persianIndex >= 0 ? String(persianIndex) : character;
    })
    .join("");
}
