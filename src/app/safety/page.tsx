import { SafetyCheckClient } from "./safety-check-client";

export default async function SafetyPage({
  searchParams,
}: {
  searchParams: Promise<{ prescriptionId?: string }>;
}) {
  const { prescriptionId } = await searchParams;
  return <SafetyCheckClient prescriptionId={prescriptionId ?? ""} />;
}
