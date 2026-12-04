import { bindCalculationContract } from "@/lib/astrology/calculation-contract";
import * as Astronomy from "astronomy-engine";
import { lahiriMoonLongitude } from "@/lib/astrology/own-engine/lahiri-moon";
import { civilPanchangDay, type ChoghadiyaWindow } from "@/lib/astrology/own-engine/panchang-solar";
import { panchangLunarFields } from "@/lib/astrology/own-engine/panchang-lunar";
import { julianDayFromUtc, parseTimezoneOffsetToHours, namedTimezone } from "@/lib/astrology/own-engine/time";
import { siderealLongitude } from "@/lib/astrology/own-engine/natal-coordinates";
import { nextPanchangTransitions, type PanchangTransition } from "@/lib/astrology/own-engine/panchang-transitions";

export type PremiumPanchangInput = {
  date: string | Date;
  latitude: number;
  longitude: number;
  timezone?: string | number;
  place?: string;
  includeLunarTransitions?: boolean;
};

export type PremiumPanchangResult = {
  date: string;
  location: string;
  timezone: string;
  sunrise: string | null;
  sunset: string | null;
  moonrise: string | null;
  moonset: string | null;
  tithi: string;
  paksha: "Shukla Paksha" | "Krishna Paksha";
  nakshatra: string;
  nakshatraPada: number;
  yoga: string;
  karana: string;
  vaar: string;
  rahuKaal: string | null;
  yamaganda: string | null;
  gulikaKaal: string | null;
  abhijitMuhurat: string | null;
  nextTransitions?: PanchangTransition[];
  choghadiya: { day: ChoghadiyaWindow[]; night: ChoghadiyaWindow[] };
  metadata: {
    calculationMode: "astronomy_engine_internal_provider_verified";
    verificationLevel: "provider_verified";
    externalVerification: false;
    verified: false;
    missingFields: string[];
    source: "naksharix_internal_astronomy_engine";
    limitations: string[];
  };
};

export function calculatePremiumPanchang(input: PremiumPanchangInput): PremiumPanchangResult {
  const {latitude, longitude} = input;
  const timezoneText = String(input.timezone ?? "+05:30");
  const timezoneOffset = parseTimezoneOffsetToHours(timezoneText, localDateText(input.date), "12:00");
  const localNoonUtc = localNoonToUtc(input.date, timezoneOffset);
  const lunar = lunarFieldsAt(localNoonUtc);
  const day = civilPanchangDay(localNoonUtc, latitude, longitude, timezoneOffset, namedTimezone(timezoneText));
  const sunTimes = day.sun, moonTimes = day.events(Astronomy.Body.Moon), dayWindow = day.dayWindows;
  const clock = (event: Date | null) => event && day.minute(event);
  const missingFields = [
    sunTimes.rise ? null : "Sunrise",
    sunTimes.set ? null : "Sunset",
    dayWindow ? null : "Rahu Kaal/Yamaganda/Gulika/Abhijit"
  ].filter(Boolean) as string[];

  return bindCalculationContract({
    date: day.date,
    location: input.place ?? `${latitude}, ${longitude}`,
    timezone: timezoneText,
    sunrise: clock(sunTimes.rise),
    sunset: clock(sunTimes.set),
    moonrise: clock(moonTimes.rise),
    moonset: clock(moonTimes.set),
    ...lunar,
    ...(input.includeLunarTransitions ? {
      nextTransitions: nextPanchangTransitions(localNoonUtc, lunar, lunarFieldsAt, day.localStamp)
    } : {}),
    vaar: day.vaar,
    choghadiya: {day: day.dayChoghadiya, night: day.nightChoghadiya},
    rahuKaal: dayWindow?.rahuKaal ?? null,
    yamaganda: dayWindow?.yamaganda ?? null,
    gulikaKaal: dayWindow?.gulikaKaal ?? null,
    abhijitMuhurat: dayWindow?.abhijitMuhurat ?? null,
    metadata: {
      calculationMode: "astronomy_engine_internal_provider_verified",
      verificationLevel: "provider_verified",
      externalVerification: false,
      verified: false,
      missingFields,
      source: "naksharix_internal_astronomy_engine",
      limitations: [
        "Panchang values are deterministic provider-regression-tested, not externally fixture-verified.",
        "Tithi, Nakshatra, Yoga, and Karana are sampled at local noon for the selected date.",
        "Cross-check with a trusted Panchang source for critical Muhurat decisions."
      ]
    }
  }, "panchang");
}

function lunarFieldsAt(date: Date) {
  const time = Astronomy.MakeTime(date);
  const sun = siderealLongitude("Sun", time, julianDayFromUtc(date), "historical_nonlunar");
  return panchangLunarFields(sun, lahiriMoonLongitude(time));
}

function localNoonToUtc(date: string | Date, timezoneOffset: number) {
  const parts = localDateParts(date instanceof Date ? date : new Date(`${localDateText(date)}T00:00:00.000Z`), 0);
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12) - timezoneOffset * 60 * 60 * 1000);
}

function localDateParts(date: Date, timezoneOffset: number) {
  const local = new Date(date.getTime() + timezoneOffset * 60 * 60 * 1000);
  return { year: local.getUTCFullYear(), month: local.getUTCMonth() + 1, day: local.getUTCDate() };
}

function localDateText(date: string | Date) {
  if (date instanceof Date) return date.toISOString().slice(0, 10);
  return String(date).slice(0, 10);
}
