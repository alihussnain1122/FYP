const KARACHI_OFFSET_MINUTES = 5 * 60;
const KARACHI_OFFSET_MS = KARACHI_OFFSET_MINUTES * 60_000;

export function karachiDate(timestamp: number): string {
  return new Date(timestamp + KARACHI_OFFSET_MS).toISOString().slice(0, 10);
}

export function addCalendarDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return next.toISOString().slice(0, 10);
}

export function timestampForKarachiDateTime(
  date: string,
  time: string,
): number | null {
  const dateParts = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const timeParts = time.match(/^(\d{2}):(\d{2})$/);
  if (!dateParts || !timeParts) return null;
  const [, year, month, day] = dateParts;
  const [, hour, minute] = timeParts;
  const numericHour = Number(hour);
  const numericMinute = Number(minute);
  if (numericHour > 23 || numericMinute > 59) return null;
  return (
    Date.UTC(
      Number(year),
      Number(month) - 1,
      Number(day),
      numericHour,
      numericMinute,
    ) - KARACHI_OFFSET_MS
  );
}

export function findNextDailyOccurrence(
  alarmTime: string,
  startDate: string,
  endDate: string,
  afterTimestamp: number,
): number | null {
  const today = karachiDate(afterTimestamp);
  let date = today > startDate ? today : startDate;
  while (date <= endDate) {
    const occurrence = timestampForKarachiDateTime(date, alarmTime);
    if (occurrence !== null && occurrence > afterTimestamp) {
      return occurrence;
    }
    date = addCalendarDays(date, 1);
  }
  return null;
}

export function getFirstDoseDate(
  alarmTime: string,
  today: string,
  now: number,
): string {
  const todayOccurrence = timestampForKarachiDateTime(today, alarmTime);
  return todayOccurrence !== null && todayOccurrence > now
    ? today
    : addCalendarDays(today, 1);
}
