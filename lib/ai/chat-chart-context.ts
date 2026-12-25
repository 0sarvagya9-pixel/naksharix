import "server-only";

import { bindCalculationContract, calculationMethodContract } from "@/lib/astrology/calculation-contract";
import { calculateInternalChart } from "@/lib/astrology/premium-engine/chart";
import type { ParsedChatContext } from "@/lib/ai/gemini";
import { searchPlaceDirectory, type PlaceSuggestion } from "@/lib/location/place-directory";

export type ResolvedChatChartResult =
  | {
      status: "calculated";
      place: PlaceSuggestion;
      dateOfBirth: string;
      timeOfBirth: string;
      chartFacts: {
        method: string;
        birthPlaceResolved: string;
        timezone: string;
        ayanamsa: string;
        ayanamsaDegree: number | null;
        ascendant: string | null;
        ascendantDegree: number | null;
        moonSign: string | null;
        lunarMansion: { name: string | null; pada: number | null };
        planets: Array<{ planet: string; sign: string | null; degree: number | null; house?: number | null; retrograde?: boolean | null }>;
        currentMahadasha: { lord: string; startsAt: string; endsAt: string } | null;
      };
    }
  | {
      status: "incomplete" | "invalid_date" | "invalid_time" | "unresolved_place";
      missing: string[];
      note: string;
    }
  | {
      status: "none";
    };

const MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

const DEVANAGARI_CITY_ALIASES: Record<string, string> = {
  "दिल्ली": "Delhi, India",
  "नई दिल्ली": "New Delhi, India",
  "मुंबई": "Mumbai, India",
  "बंबई": "Mumbai, India",
  "जयपुर": "Jaipur, India",
  "लखनऊ": "Lucknow, India",
  "वाराणसी": "Varanasi, India",
  "बनारस": "Varanasi, India",
  "पुणे": "Pune, India",
  "कोलकाता": "Kolkata, India",
  "चेन्नई": "Chennai, India",
  "बेंगलुरु": "Bengaluru, India",
  "बंगलौर": "Bengaluru, India",
  "हैदराबाद": "Hyderabad, India",
  "अहमदाबाद": "Ahmedabad, India",
  "इंदौर": "Indore, India",
  "भोपाल": "Bhopal, India",
  "पटना": "Patna, India",
  "सूरत": "Surat, India",
  "चंडीगढ़": "Chandigarh, India",
  "अमृतसर": "Amritsar, India",
  "जोधपुर": "Jodhpur, India",
  "आगरा": "Agra, India",
  "प्रयागराज": "Prayagraj, India",
  "हरिद्वार": "Haridwar, India",
  "उज्जैन": "Ujjain, India",
};

function isValidCalendarDate(year: number, month: number, day: number) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
}

export function parseBirthDateStrict(raw: string): string | null {
  const value = raw.trim();
  let match = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (!isValidCalendarDate(year, month, day)) return null;
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  match = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (match) {
    const first = Number(match[1]);
    const second = Number(match[2]);
    const year = Number(match[3]);
    // Prefer DD/MM/YYYY for Indian conventions unless first <= 12 and second > 12
    const day = first <= 12 && second > 12 ? second : first;
    const month = first <= 12 && second > 12 ? first : second;
    if (!isValidCalendarDate(year, month, day)) return null;
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  match = value.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (match) {
    const day = Number(match[1]);
    const month = MONTH_MAP[match[2].toLowerCase()];
    const year = Number(match[3]);
    if (!month || !isValidCalendarDate(year, month, day)) return null;
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  match = value.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (match) {
    const month = MONTH_MAP[match[1].toLowerCase()];
    const day = Number(match[2]);
    const year = Number(match[3]);
    if (!month || !isValidCalendarDate(year, month, day)) return null;
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  return null;
}

export function parseBirthTimeStrict(raw: string): string | null {
  const value = raw.trim().toLowerCase();
  const match = value.match(/^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(am|pm)?$/);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = match[2] !== undefined ? Number(match[2]) : 0;
  const meridiem = match[3];
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || minute < 0 || minute > 59) return null;
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    if (meridiem === "am") {
      if (hour === 12) hour = 0;
    } else if (hour < 12) {
      hour += 12;
    }
  } else if (hour < 0 || hour > 23) {
    return null;
  }
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function resolveChatPlace(rawPlace: string): PlaceSuggestion | null {
  const cleaned = rawPlace.trim().replace(/[?.!,;:]+$/, "");
  if (cleaned.length < 2) return null;
  const mapped = DEVANAGARI_CITY_ALIASES[cleaned] ?? cleaned;
  const suggestions = searchPlaceDirectory(mapped);
  if (!suggestions.length) {
    const firstToken = mapped.split(",")[0]?.trim();
    if (firstToken && firstToken !== mapped) {
      return searchPlaceDirectory(firstToken)[0] ?? null;
    }
    return null;
  }
  return suggestions[0];
}

export function resolveChatBirthChartContext(parsed: ParsedChatContext): ResolvedChatChartResult {
  const hasAny = Boolean(parsed.birthDate || parsed.birthTime || parsed.birthPlace);
  if (!hasAny) return { status: "none" };

  const missing: string[] = [];
  if (!parsed.birthDate) missing.push("birth date");
  if (!parsed.birthTime) missing.push("exact birth time");
  if (!parsed.birthPlace) missing.push("birth place");

  if (missing.length > 0) {
    return {
      status: "incomplete",
      missing,
      note: `Server chart status: incomplete birth details (missing ${missing.join(", ")}). Do not invent Lagna, Rashi, Nakshatra, Dasha, or planetary positions; ask cleanly for the missing ${missing.join(" and ")}.`,
    };
  }

  const dateOfBirth = parseBirthDateStrict(parsed.birthDate!);
  if (!dateOfBirth) {
    return {
      status: "invalid_date",
      missing: ["valid birth date (YYYY-MM-DD or DD Month YYYY)"],
      note: `Server chart status: the supplied birth date "${parsed.birthDate}" could not be validated as a real calendar date. Ask the user to confirm the exact birth date and do not invent chart placements.`,
    };
  }

  const timeOfBirth = parseBirthTimeStrict(parsed.birthTime!);
  if (!timeOfBirth) {
    return {
      status: "invalid_time",
      missing: ["valid birth time (HH:MM AM/PM or 24-hour HH:MM)"],
      note: `Server chart status: the supplied birth time "${parsed.birthTime}" could not be validated. Ask the user to confirm the exact birth time (with AM/PM) and do not invent chart placements.`,
    };
  }

  const place = resolveChatPlace(parsed.birthPlace!);
  if (!place) {
    return {
      status: "unresolved_place",
      missing: ["recognized city and country"],
      note: `Server chart status: the birth place "${parsed.birthPlace}" could not be matched to verified geographic coordinates and timezone. Ask the user for the nearest major city and country and do not invent chart placements.`,
    };
  }

  const chart = calculateInternalChart({
    dateOfBirth,
    timeOfBirth,
    latitude: place.latitude,
    longitude: place.longitude,
    timezone: place.timezone,
  });

  const nowIso = new Date().toISOString();
  const activeTransition =
    chart.dasha?.transitions.find((period) => period.startsAt <= nowIso && period.endsAt >= nowIso) ??
    chart.dasha?.transitions[0] ??
    null;

  const chartFacts = bindCalculationContract(
    {
      method: calculationMethodContract.natal.aiContextLabel,
      birthPlaceResolved: place.displayName,
      timezone: place.timezone,
      ayanamsa: chart.ayanamsa.label,
      ayanamsaDegree: chart.ayanamsa.degree,
      ascendant: chart.ascendant.sign,
      ascendantDegree: chart.ascendant.degree,
      moonSign: chart.moon.sign,
      lunarMansion: chart.nakshatra,
      planets: chart.planets.map(({ planet, sign, degree, house, retrograde }) => ({
        planet,
        sign,
        degree,
        house,
        retrograde,
      })),
      currentMahadasha: activeTransition
        ? { lord: activeTransition.lord, startsAt: activeTransition.startsAt, endsAt: activeTransition.endsAt }
        : null,
    },
    "ai_context"
  );

  return {
    status: "calculated",
    place,
    dateOfBirth,
    timeOfBirth,
    chartFacts,
  };
}
