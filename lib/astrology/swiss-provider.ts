import "server-only";
import { nakshatraBirthAttributes } from "@/lib/matching/kundli-matching";

import { localBirthToUtcDate, namedTimezone, normalizeBirthDate, normalizeBirthTime, parseBirthDateTime, parseTimezoneOffsetToHours } from "./own-engine/time";
import { calculatePanchang } from "./own-engine/panchang";
import {nakshatraFromLongitude} from "@/lib/astrology/own-engine/nakshatra";
import {navamsaSignFromLongitude} from "@/lib/astrology/own-engine/charts";
import { calculateKundli, wholeSignHouse, type SwissKundliPlanet, type SwissKundliResult } from "@/lib/astrology/swiss-kundli";
import type { AstrologyBirthInput, BirthChartData, HousePosition, PlanetPosition } from "@/lib/astrology/types";

const rashis = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
export function createSwissBirthChart(input: AstrologyBirthInput): BirthChartData {
  const dateOfBirth = normalizeBirthDate(input.dateOfBirth), timeOfBirth = normalizeBirthTime(input.timeOfBirth);
  const timezoneOffset = parseTimezoneOffsetToHours(input.timezone, dateOfBirth, timeOfBirth);
  const birthInstant = localBirthToUtcDate(parseBirthDateTime(dateOfBirth, timeOfBirth), timezoneOffset);
  const kundli = calculateKundli(dateOfBirth, timeOfBirth, input.latitude, input.longitude, timezoneOffset);
  logKundliDebug(input, kundli, timezoneOffset);

  const planetPositions = toPlanetPositions(kundli.planets);
  const lagnaChart = toWholeSignChart(kundli.ascendant.rashiNumber, planetPositions);
  const navamsaAscendant = navamsaSignFromLongitude(kundli.ascendant.longitude);
  const navamsaPositions = toNavamsaPositions(kundli.planets, navamsaAscendant.rashiNumber);
  const navamsaChart = toWholeSignChart(navamsaAscendant.rashiNumber, navamsaPositions);
  const moon = planetPositions.find((planet) => planet.planet === "Moon");
  const sun = planetPositions.find((planet) => planet.planet === "Sun");
  if (moon?.absoluteLongitude === undefined || sun?.absoluteLongitude === undefined) throw Error("Swiss chart lacks lunar or solar longitude.");
  const moonNakshatra = nakshatraFromLongitude(moon.absoluteLongitude);
  return {
    profile: { name: input.name, gender: input.gender },
    birthDetails: {
      dateOfBirth,
      timeOfBirth: input.timeOfBirth,
      birthPlace: input.birthPlace,
      latitude: input.latitude,
      longitude: input.longitude,
      timezone: input.timezone
    },
    panchang: calculatePanchang({date: birthInstant, latitude: input.latitude, longitude: input.longitude,
      timezoneOffset, zone: namedTimezone(input.timezone), sunLongitude: sun.absoluteLongitude, moonLongitude: moon.absoluteLongitude}),
    avakhada: {
      moonSign: moon.sign,
      sunSign: sun.sign,
      ascendant: kundli.ascendant.rashi,
      nakshatra: moonNakshatra.name,
      ...nakshatraBirthAttributes(moonNakshatra.name, input.language ?? input.locale)
    },
    charts: {
      lagna: lagnaChart,
      navamsa: navamsaChart
    },
    planetPositions,
    housePositions: lagnaChart,
    vimshottariDasha: [],
    manglikDosha: unavailableDosha("Core dosha analysis runs in the report enrichment layer."),
    kaalSarpDosha: {
      present: false,
      severity: "Not verified",
      summary: "Kaal Sarp requires a dedicated node-axis verification pass and is not asserted by this engine yet.",
      remedies: ["Avoid fear-based conclusions from a single factor."]
    },
    sadeSati: {
      status: "Not verified",
      guidance: "Sade Sati needs Saturn transit comparison with natal Moon. This engine keeps it unclaimed until transit verification is enabled."
    },
    nakshatraAnalysis: `${moonNakshatra.name} and pada ${moonNakshatra.pada} are calculated from the Moon's sidereal longitude.`,
    lagnaAnalysis: `${kundli.ascendant.rashi} Lagna at ${kundli.ascendant.degreeInSign.toFixed(2)}° sets the whole-sign first house.`,
    remedies: ["Calculation not available yet."],
    calculationMeta: {
      provider: "swiss",
      ayanamsaName: kundli.ayanamsa,
      ayanamsaDegree: kundli.ayanamsaDegree,
      houseSystem: kundli.houseSystem,
      nodeMode: kundli.nodeType,
      julianDay: kundli.julianDayUtc,
      utcDate: birthInstant.toISOString(),
      ascendantLongitude: kundli.ascendant.longitude
    }
  };
}

function toPlanetPositions(planets: SwissKundliPlanet[]): PlanetPosition[] {
  return planets.map((planet) => {
    const absoluteLongitude = planet.longitude;
    const nakshatra = nakshatraFromLongitude(absoluteLongitude);
    return {
      planet: planet.name,
      sign: planet.rashi,
      house: planet.house,
      degree: planet.degreeInSign,
      absoluteLongitude,
      nakshatra: nakshatra.name,
      pada: nakshatra.pada,
      retrograde: planet.retrograde
    };
  });
}

function toNavamsaPositions(planets: SwissKundliPlanet[], navamsaAscendantSignNumber: number): PlanetPosition[] {
  return planets.map((planet) => {
    const navamsa = navamsaSignFromLongitude(planet.longitude);
    const longitudeInNavamsa = navamsa.degreeInSign;
    const nakshatra = nakshatraFromLongitude(planet.longitude);
    return {
      planet: planet.name,
      sign: navamsa.rashi,
      house: wholeSignHouse(navamsa.rashiNumber, navamsaAscendantSignNumber),
      degree: longitudeInNavamsa,
      absoluteLongitude: planet.longitude,
      nakshatra: nakshatra.name,
      pada: nakshatra.pada,
      retrograde: planet.retrograde
    };
  });
}

function toWholeSignChart(ascendantSignNumber: number, planets: PlanetPosition[]): HousePosition[] {
  return Array.from({ length: 12 }, (_, index) => {
    const house = index + 1;
    const rashiNumber = ((ascendantSignNumber + house - 2) % 12) + 1;
    return {
      house,
      sign: rashis[rashiNumber - 1],
      planets: planets.filter((planet) => planet.house === house).map((planet) => planet.planet)
    };
  });
}

function unavailableDosha(summary: string) {
  return { present: false, severity: "Not verified", summary, remedies: ["Avoid fear-based conclusions from a single factor."] };
}

function logKundliDebug(input: AstrologyBirthInput, kundli: SwissKundliResult, timezoneOffset: string | number) {
  if (process.env.NODE_ENV === "production" || process.env.KUNDLI_DEBUG !== "true") return;
  console.info("[Naksharix Kundli Debug]", {
    input: {
      dateOfBirth: normalizeBirthDate(input.dateOfBirth),
      timeOfBirth: input.timeOfBirth,
      birthPlace: input.birthPlace,
      latitude: input.latitude,
      longitude: input.longitude,
      timezone: input.timezone,
      timezoneOffset,
      language: input.language
    },
    ascendant: kundli.ascendant,
    planets: kundli.planets.map((planet) => {
      const nakshatra = nakshatraFromLongitude(planet.longitude);
      return {
        planet: planet.name,
        siderealLongitude: planet.longitude,
        rashi: planet.rashi,
        degreeInRashi: planet.degreeInSign,
        house: planet.house,
        nakshatra: nakshatra.name,
        pada: nakshatra.pada
      };
    })
  });
}
