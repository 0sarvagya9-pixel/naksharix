import { normalizeBirthDate } from "./own-engine/time";
import { todayInTimezone } from "./timezone-offset";

export const cityPresets = {
  delhi:   { label: "Delhi, India",        latitude: 28.6139,  longitude: 77.209,   timezone: "Asia/Kolkata" },
  mumbai:  { label: "Mumbai, India",        latitude: 19.076,   longitude: 72.8777,  timezone: "Asia/Kolkata" },
  newyork: { label: "New York, USA",        latitude: 40.7128,  longitude: -74.006,  timezone: "America/New_York" },
  london:  { label: "London, UK",           latitude: 51.5074,  longitude: -0.1278,  timezone: "Europe/London" },
  sydney:  { label: "Sydney, Australia",    latitude: -33.8688, longitude: 151.2093, timezone: "Australia/Sydney" },
} as const;

type CityKey = keyof typeof cityPresets;

export function panchangSelection(params?: { date?: string; city?: string }) {
  const selectedCity = normalizeCity(params?.city);
  const city = cityPresets[selectedCity];
  const date = params?.date;
  const selectedDate = validDate(date) ? date : todayInTimezone(city.timezone);
  return {selectedCity, city, selectedDate};
}

function normalizeCity(value?: string): CityKey {
  return typeof value === "string" && Object.hasOwn(cityPresets, value) ? value as CityKey : "delhi";
}

function validDate(value?: string): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  try {
    return normalizeBirthDate(value) === value;
  } catch {
    return false;
  }
}
