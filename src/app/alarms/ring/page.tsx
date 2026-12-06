import { AlarmRingExperience } from "@/components/alarms/alarm-ring-experience";

export default async function AlarmRingPage({
  searchParams,
}: {
  searchParams: Promise<{ alarmId?: string }>;
}) {
  const { alarmId } = await searchParams;
  return <AlarmRingExperience alarmId={alarmId ?? ""} />;
}
