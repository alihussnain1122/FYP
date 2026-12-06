const easternArabicDigits = "٠١٢٣٤٥٦٧٨٩";
const persianDigits = "۰۱۲۳۴۵۶۷۸۹";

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
