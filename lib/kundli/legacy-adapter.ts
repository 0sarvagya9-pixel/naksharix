import "server-only";

import { z } from "zod";
import { birthDetailsSchema } from "@/lib/validations/astrology";
import { normalizeBirthInput } from "@/lib/astrology/normalize";
import { normalizeBirthDate, normalizeBirthTime, parseTimezoneOffsetToHours } from "@/lib/astrology/own-engine/time";
import { AstrologyProviderUnavailableError, getAstrologyProvider } from "@/lib/astrology/provider";
import { bindCalculationContract } from "@/lib/astrology/calculation-contract";
import type { BirthChartData } from "@/lib/astrology/types";

// The legacy request uses birthDate/birthTime; the shared engine uses
// dateOfBirth/timeOfBirth. Validate the same civil instant before calculation.
export const legacyKundliSchema = birthDetailsSchema.superRefine((input, context) => {
  try {
    const date = normalizeBirthDate(input.birthDate);
    const time = normalizeBirthTime(input.birthTime);
    parseTimezoneOffsetToHours(input.timezone, date, time);
  } catch {
    context.addIssue({ code: "custom", path: ["birthTime"], message: "Enter a valid birth date, time and timezone. For an ambiguous local time, supply its recorded UTC offset." });
  }
});

const houseSchema = z.object({ house: z.number().int().min(1).max(12), sign: z.string().min(1), planets: z.array(z.string()).optional() });
const housesSchema = z.array(houseSchema).length(12).refine(rows => new Set(rows.map(row => row.house)).size === 12);
const doshaSchema = z.object({ available: z.boolean().optional(), present: z.boolean(), summary: z.string(), remedies: z.array(z.string()) });
const usableChartSchema = z.object({
  planetPositions: z.array(z.object({ planet: z.string(), sign: z.string().min(1), absoluteLongitude: z.number().finite().min(0).lt(360), house: z.number().int().min(1).max(12) })).length(9)
    .refine(rows => ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"].every(name => rows.filter(row => row.planet === name).length === 1)),
  housePositions: housesSchema,
  charts: z.object({ lagna: housesSchema, navamsa: housesSchema }),
  vimshottariDasha: z.array(z.object({ planet: z.string(), startsAt: z.string(), endsAt: z.string() })).min(1),
  panchang: z.object({ date: z.string(), tithi: z.string(), nakshatra: z.string(), rahuKaal: z.string(), sunrise: z.string(), sunset: z.string() }),
  manglikDosha: doshaSchema,
  kaalSarpDosha: doshaSchema,
  yogaAnalysis: z.object({ detected: z.array(z.object({ name: z.string(), detected: z.boolean(), basis: z.string(), interpretation: z.string(), caveat: z.string() })), note: z.string() }),
  calculationMeta: z.object({ provider: z.enum(["own_engine", "swiss"]), ayanamsaName: z.string(), houseSystem: z.string(), nodeMode: z.string(), utcDate: z.string() })
});

/** Project a real shared chart into the historical storage/response field names. */
export function legacyKundliFromChart(value: unknown) {
  if (!usableChartSchema.safeParse(value).success) throw new AstrologyProviderUnavailableError();
  const chart = value as BirthChartData;
  return bindCalculationContract({
    planetPositions: chart.planetPositions,
    houses: chart.housePositions,
    lagnaChart: chart.charts.lagna,
    navamsaChart: chart.charts.navamsa,
    dashas: chart.vimshottariDasha,
    yogas: chart.yogaAnalysis!.detected.filter(yoga => yoga.detected).map(yoga => ({
      name: yoga.name, strength: "Not graded", meaning: yoga.interpretation,
      basis: yoga.basis, caveat: yoga.caveat
    })),
    doshas: [
      { name: "Manglik", ...chart.manglikDosha, remedy: chart.manglikDosha.remedies.join(" ") },
      { name: "Kaal Sarp", ...chart.kaalSarpDosha, remedy: chart.kaalSarpDosha.remedies.join(" ") }
    ],
    manglik: chart.manglikDosha,
    sadeSati: chart.sadeSati,
    panchang: chart.panchang,
    calculationMeta: chart.calculationMeta,
    // These were previously seeded samples. This adapter has no qualified
    // calculation for them, so it preserves their keys without invented values.
    transits: [],
    varshphal: null,
    lalKitabRemedies: [],
    calculationAvailability: { yogas: true, transits: false, varshphal: false, lalKitabRemedies: false },
    calculationNote: "Planet positions, charts, dashas and basic rules use the shared calculation provider. Yoga strength is not graded; transit, annual-chart and Lal Kitab calculations are unavailable in this response."
  }, "public_birth_chart");
}

export async function calculateLegacyKundli(body: z.infer<typeof legacyKundliSchema>) {
  const input = normalizeBirthInput({
    name: body.name, gender: body.gender, dateOfBirth: body.birthDate, timeOfBirth: body.birthTime,
    birthPlace: body.birthPlace, latitude: body.latitude, longitude: body.longitude,
    timezone: body.timezone, language: body.locale
  });
  try {
    return legacyKundliFromChart(await getAstrologyProvider().getBirthChart(input));
  } catch {
    // Unavailable providers and incomplete responses never reach AI or storage.
    throw new AstrologyProviderUnavailableError();
  }
}
