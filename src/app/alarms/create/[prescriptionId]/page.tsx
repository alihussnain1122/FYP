import { CreateAlarmsClient } from "./create-alarms-client";

export default async function CreateAlarmsPage({
  params,
}: {
  params: Promise<{ prescriptionId: string }>;
}) {
  const { prescriptionId } = await params;
  return <CreateAlarmsClient prescriptionId={prescriptionId} />;
}
