import { redFlagPhrases } from "@/data/red-flag-phrases";

export function normalizeRedFlagText(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/\p{M}/gu, "")
    .replace(/[يى]/gu, "ی")
    .replace(/ك/gu, "ک")
    .toLocaleLowerCase("en")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

const normalizedPhrases = redFlagPhrases.map(normalizeRedFlagText);

export function containsRedFlagPhrase(value: string): boolean {
  const normalized = ` ${normalizeRedFlagText(value)} `;
  return normalizedPhrases.some((phrase) => normalized.includes(` ${phrase} `));
}

export function requestsDiagnosisOrNewMedicine(value: string): boolean {
  const normalized = normalizeRedFlagText(value);
  return (
    /\b(diagnos(?:e|is|tic)?|prescrib(?:e|ing|tion)?|recommend(?:ation)?|new medicine|which medicine should i take)\b/u.test(
      normalized,
    ) || /(تشخیص|تجویز|کون سی دوا|نئی دوا)/u.test(normalized)
  );
}
