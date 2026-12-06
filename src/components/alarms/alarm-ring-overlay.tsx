"use client";

import { AlarmRingExperience } from "./alarm-ring-experience";

export function AlarmRingOverlay({
  alarmId,
  onFinished,
}: {
  alarmId: string;
  onFinished: () => void;
}) {
  return (
    <AlarmRingExperience alarmId={alarmId} onFinished={onFinished} overlay />
  );
}
