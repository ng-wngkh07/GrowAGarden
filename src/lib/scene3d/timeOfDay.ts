export type TimeOfDay = "dawn" | "day" | "sunset" | "night";

export function getTimeOfDayFromHour(hour: number): TimeOfDay {
  if (hour >= 5 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 17) return "day";
  if (hour >= 17 && hour < 19) return "sunset";
  return "night";
}
