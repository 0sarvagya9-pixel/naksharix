import { civilPanchangDay } from "./panchang-solar";
import { panchangLunarFields } from "./panchang-lunar";
import type { PanchangSnapshot } from "../types";

export function calculatePanchang(input: {
  date: Date;
  latitude: number;
  longitude: number;
  sunLongitude: number;
  moonLongitude: number;
  timezoneOffset?: number;
  zone?: string;
  notAvailable?: string;
}): PanchangSnapshot {
  const fallback = input.notAvailable ?? "Not available";
  const day = civilPanchangDay(input.date, input.latitude, input.longitude, input.timezoneOffset ?? 5.5, input.zone);
  const {karana, ...lunar} = panchangLunarFields(input.sunLongitude, input.moonLongitude);
  return {
    ...lunar, karan: karana, date: day.date, vaar: day.vaar,
    rahuKaal: day.dayWindows?.rahuKaal ?? fallback,
    choghadiya: day.atInstant()?.name ?? fallback,
    sunrise: day.sun.rise ? day.clock(day.sun.rise) : fallback,
    sunset: day.sun.set ? day.clock(day.sun.set) : fallback,
    festival: null, muhurat: day.dayWindows?.abhijitMuhurat ?? fallback
  };
}
