import { todayInIndia } from "@/lib/puja/observances";
import { normalizeSearchTerm, type SearchLocale } from "./public-search";

type NavigationIntent = { text: string; locale: SearchLocale; path: string; validFrom?: string; validThrough?: string };

// Final first-party Web query/page observations from 2026-12-01, Pacific Time.
// Locale describes the indexed spelling, independent of a searcher's location.
// Janam Kundali already appears in the English Kundli guide.
export const measuredNavigation: NavigationIntent[] = [
  { text: "check kundali online", locale: "en", path: "/kundli" },
  { text: "get kundali online", locale: "en", path: "/kundli" },
  { text: "janam kundali", locale: "en", path: "/kundli" },
  { text: "kundli reader online", locale: "en", path: "/kundli" },
  { text: "grahan 2027", locale: "hinglish", path: "/hi/grahan-2027" },
  { text: "chandra grahan 2027", locale: "hinglish", path: "/hi/grahan-2027" },
  { text: "learn hindu astrology easily", locale: "en", path: "/learn" },
  { text: "online weekly horoscope", locale: "en", path: "/weekly-horoscope" },
  { text: "laxmi puja 2027", locale: "hinglish", path: "/puja-calendar", validFrom: "2025-10-30", validThrough: "2027-10-29" },
  { text: "2026 rashi", locale: "hinglish", path: "/yearly-horoscope", validFrom: "2026-01-01", validThrough: "2026-12-31" },
];

const exactInputs = new Map(measuredNavigation.map(row => [normalizeSearchTerm(row.text), row]));

export function measuredNavigationPath(query: string, now = new Date()) {
  const row = exactInputs.get(normalizeSearchTerm(query));
  if (!row) return undefined;
  // The calendar shows only the next two years of observances, and the annual
  // guide rolls over on New Year's Day in India.
  if (row.validFrom && row.validThrough) {
    const today = todayInIndia(now);
    if (today < row.validFrom || today > row.validThrough) return undefined;
  }
  return row.path;
}
