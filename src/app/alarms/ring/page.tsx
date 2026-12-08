import {
  AlarmRingExperience,
  TestAlarmRingExperience,
} from "@/components/alarms/alarm-ring-experience";

export default async function AlarmRingPage({
  searchParams,
}: {
  searchParams: Promise<{ alarmId?: string; test?: string }>;
}) {
  const { alarmId, test } = await searchParams;
  if (test === "1") return <TestAlarmRingExperience />;
  return <AlarmRingExperience alarmId={alarmId ?? ""} />;
}
