import { PrescriptionDetailClient } from "./prescription-detail-client";

export default async function PrescriptionDetailsPage({
  params,
}: {
  params: Promise<{ prescriptionId: string }>;
}) {
  const { prescriptionId } = await params;
  return <PrescriptionDetailClient prescriptionId={prescriptionId} />;
}
