import { bindCalculationContract } from "@/lib/astrology/calculation-contract";
import { normalizeBirthCoordinates } from "@/lib/astrology/birth-coordinates";
import { lahiriMoonLongitude } from "@/lib/astrology/own-engine/lahiri-moon";
import * as Astronomy from "astronomy-engine";
import { meanLahiriOfDate, terrestrialTimeForCivilEphemeris } from "@/lib/astrology/own-engine/lahiri-reference";
import { calculateAscendant, calculatePlanetMotion, calculateSiderealLongitudes, NATAL_COORDINATES_VERSION } from "@/lib/astrology/own-engine/natal-coordinates";
import { calculateVimshottariDasha } from "@/lib/astrology/premium-engine/dasha";
import { nakshatraFromLongitude } from "@/lib/astrology/own-engine/nakshatra";
import {
  julianDayFromUtc,
  localBirthToUtcDate,
  normalizeBirthDate,
  normalizeBirthTime,
  normalizeDegrees,
  parseBirthDateTime,
  parseTimezoneOffsetToHours
} from "@/lib/astrology/own-engine/time";
import { lahiriAyanamsa, longitudeToRashi, wholeSignHouse, boundedDegreeDisplay } from "@/lib/astrology/own-engine/zodiac";
import type { CanonicalChartInput, CanonicalChartResult, CanonicalPlanet, PhysicalLongitudeMethod } from "@/lib/astrology/ephemeris/types";

type PlanetName = CanonicalPlanet["planet"];

const planetOrder: PlanetName[] = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];

export type InternalChartInput = Partial<CanonicalChartInput> & {
  date?: string;
  time?: string;
  place?: string;
  house_system?: string;
};

type LunarLongitude = (time: Astronomy.AstroTime) => number;

export function calculateInternalChart(input: InternalChartInput, moonLongitude: LunarLongitude = lahiriMoonLongitude): CanonicalChartResult {
  const normalized = normalizeChartInput(input);
  const dateText = normalizeBirthDate(normalized.dateOfBirth);
  const timeText = normalizeBirthTime(normalized.timeOfBirth);
  const parts = parseBirthDateTime(dateText, timeText);
  const timezoneOffset = parseTimezoneOffsetToHours(normalized.timezone, dateText, timeText);
  const utcDate = localBirthToUtcDate(parts, timezoneOffset);
  const julianDay = julianDayFromUtc(utcDate);
  const time = Astronomy.MakeTime(utcDate);
  const ayanamsa = lahiriAyanamsa(julianDay);
  const ascendantLongitude = calculateAscendant(julianDay, normalized.latitude, normalized.longitude);
  const ascendantRashi = longitudeToRashi(ascendantLongitude);
  const physicalMethod = normalized.physicalLongitudeMethod ?? "historical_nonlunar";
  if (physicalMethod !== "historical_nonlunar" && physicalMethod !== "apparent_iae_p03") {
    throw new Error("Unsupported physical longitude method.");
  }
  if (normalized.ayanamsa !== "lahiri") {
    throw new Error("The internal chart requires Lahiri ayanamsha.");
  }
  if (!/^(?:vedic[ _-]+)?whole[ _-]+sign$/i.test(normalized.houseSystem ?? "")) {
    throw new Error("The internal chart requires whole-sign houses.");
  }
  const longitudes = calculateSiderealLongitudes(time, julianDay, physicalMethod, moonLongitude);
  const planets = buildCanonicalPlanets(longitudes, ascendantRashi.rashiNumber, time, julianDay, physicalMethod, moonLongitude);
  const moon = planets.find((planet) => planet.planet === "Moon");
  const moonNakshatra = moon?.absoluteLongitude != null ? nakshatraFromLongitude(moon.absoluteLongitude) : { name: null, pada: null };
  const dasha = moon?.absoluteLongitude != null
    ? calculateVimshottariDasha({ moonLongitude: moon.absoluteLongitude, birthDateTime: utcDate, currentDate: new Date() })
    : null;

  return bindCalculationContract({
    normalizedInput: {
      ...normalized,
      dateOfBirth: dateText,
      timeOfBirth: timeText,
      timezone: normalized.timezone,
      ayanamsa: normalized.ayanamsa ?? "lahiri",
      houseSystem: normalized.houseSystem ?? "Vedic Whole Sign"
    },
    ayanamsa: {
      key: "lahiri",
      label: "Lahiri / Chitra Paksha",
      degree: round(ayanamsa),
      ...(physicalMethod === "apparent_iae_p03" ? {physicalMeanDegree: round(meanLahiriOfDate(terrestrialTimeForCivilEphemeris(time)))} : {}),
      verified: false
    },
    ascendant: {
      sign: ascendantRashi.rashi,
      degree: boundedDegreeDisplay(ascendantRashi.degreeInSign,6),
      absoluteLongitude: ascendantLongitude
    },
    moon: {
      sign: moon?.sign ?? null,
      degree: moon?.degree ?? null,
      absoluteLongitude: moon?.absoluteLongitude ?? null
    },
    nakshatra: {
      name: moonNakshatra.name,
      pada: moonNakshatra.pada
    },
    planets,
    houses: buildWholeSignHouses(ascendantRashi.rashiNumber, planets),
    dasha: dasha
      ? {
          startingMahadashaLord: dasha.startingMahadashaLord,
          balanceAtBirth: `${dasha.balanceAtBirthYears} years`,
          transitions: dasha.mahadashas.slice(0, 9).map((period) => ({
            lord: period.lord,
            startsAt: period.startsAt,
            endsAt: period.endsAt
          })),
          verified: false
        }
      : undefined,
    metadata: {
      natalCoordinatesVersion: NATAL_COORDINATES_VERSION,
      provider: "naksharix_astronomy_engine_lahiri_internal",
      calculationMode: physicalMethod === "apparent_iae_p03"
        ? "internal_apparent_planets_iae_lahiri_p03_historical_nodes_houses"
        : "astronomy_engine_geocentric_sidereal_limited_internal",
      ...(physicalMethod === "apparent_iae_p03" ? {physicalLongitudeMethod: physicalMethod} : {}),
      precisionLevel: "provider_verified",
      verified: false,
      limitations: [
        ...(physicalMethod === "apparent_iae_p03" ? ["Physical planets use the IAE J2000/P03 mean Lahiri origin. The ascendant and mean nodes retain the historical origin shown in ayanamsa.degree."] : []),
        "Planet positions are calculated internally with astronomy-engine and Lahiri sidereal conversion.",
        "Ascendant and planet positions are provider-regression-tested but not externally verified.",
        "Rahu uses mean lunar node formula; Ketu is opposite Rahu.",
        "Combustion is a calculated proximity flag, not a reviewed predictive judgment.",
        "No external premium precision claim should be made until trusted external fixtures pass."
      ]
    }
  }, "natal_chart");
}

function normalizeChartInput(input: InternalChartInput): CanonicalChartInput {
  const dateOfBirth = input.dateOfBirth ?? input.date;
  const timeOfBirth = input.timeOfBirth ?? input.time;
  const birthPlace = input.birthPlace ?? input.place ?? "Unknown";
  const { latitude, longitude } = normalizeBirthCoordinates(input.latitude, input.longitude);

  if (!dateOfBirth) throw new Error("Date is required for chart calculation.");
  if (!timeOfBirth) throw new Error("Time is required for chart calculation.");

  return {
    ...input,
    name: input.name ?? "Internal calculation",
    gender: input.gender ?? "not_specified",
    dateOfBirth,
    timeOfBirth,
    birthPlace,
    latitude,
    longitude,
    timezone: input.timezone ?? "Asia/Kolkata",
    language: input.language ?? "en",
    houseSystem: input.houseSystem ?? input.house_system ?? "Vedic Whole Sign",
    ayanamsa: input.ayanamsa ?? "lahiri"
  };
}

function buildCanonicalPlanets(longitudes: Record<PlanetName, number>, ascendantSignNumber: number, time: Astronomy.AstroTime, julianDay: number, method: PhysicalLongitudeMethod, moonLongitude: LunarLongitude): CanonicalPlanet[] {
  const sunLongitude = longitudes.Sun;

  return planetOrder.map((planet) => {
    const absoluteLongitude = longitudes[planet];
    const rashi = longitudeToRashi(absoluteLongitude);
    const motion = calculatePlanetMotion(planet, time, julianDay, method, moonLongitude);

    return {
      planet,
      sign: rashi.rashi,
      degree: boundedDegreeDisplay(rashi.degreeInSign,6),
      absoluteLongitude,
      house: wholeSignHouse(rashi.rashiNumber, ascendantSignNumber),
      ...motion,
      combust: combustionFlag(planet, absoluteLongitude, sunLongitude)
    };
  });
}


function combustionFlag(planet: PlanetName, planetLongitude: number, sunLongitude: number) {
  if (planet === "Sun" || planet === "Moon" || planet === "Rahu" || planet === "Ketu") return null;
  return Math.abs(signedDelta(planetLongitude - sunLongitude)) <= 8.5;
}

function buildWholeSignHouses(ascendantSignNumber: number, planets: CanonicalPlanet[]) {
  return Array.from({ length: 12 }, (_, index) => {
    const house = index + 1;
    const signNumber = ((ascendantSignNumber + house - 2) % 12) + 1;
    return {
      house,
      sign: longitudeToRashi((signNumber - 1) * 30).rashi,
      planets: planets.filter((planet) => planet.house === house).map((planet) => planet.planet)
    };
  });
}

function signedDelta(value: number) {
  const normalized = normalizeDegrees(value);
  return normalized > 180 ? normalized - 360 : normalized;
}

function round(value: number, digits = 6) {
  return Number(value.toFixed(digits));
}
