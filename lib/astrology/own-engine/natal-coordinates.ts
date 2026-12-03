import * as Astronomy from "astronomy-engine";
import type { CanonicalPlanet, PhysicalLongitudeMethod } from "../ephemeris/types";
import { apparentTropicalToMeanLahiri, terrestrialTimeForCivilEphemeris } from "./lahiri-reference";
import { lahiriMoonLongitude } from "./lahiri-moon";
import { estimateSiderealMotion } from "./motion";
import { localSiderealTimeDegrees, normalizeDegrees } from "./time";
import { tropicalToSidereal } from "./zodiac";

export const NATAL_COORDINATES_VERSION = "naksharix-natal-coordinates/1";
type PlanetName = CanonicalPlanet["planet"];
type LunarLongitude = (time: Astronomy.AstroTime) => number;
type SupportedBody = Exclude<PlanetName, "Rahu" | "Ketu">;
const physicalBodies: SupportedBody[] = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];

export function calculateSiderealLongitudes(time: Astronomy.AstroTime, julianDay: number, method: PhysicalLongitudeMethod = "historical_nonlunar", moonLongitude: LunarLongitude = lahiriMoonLongitude): Record<PlanetName, number> {
  const entries: Array<[PlanetName, number]> = physicalBodies.map((body) => [body, siderealLongitude(body, time, julianDay, method, moonLongitude)]);
  const rahu = meanRahuLongitude(julianDay);
  entries.push(["Rahu", rahu], ["Ketu", normalizeDegrees(rahu + 180)]);
  return Object.fromEntries(entries) as Record<PlanetName, number>;
}

export function siderealLongitude(body: SupportedBody, time: Astronomy.AstroTime, julianDay: number, method: PhysicalLongitudeMethod, moonLongitude: LunarLongitude = lahiriMoonLongitude) {
  if (body === "Moon") return moonLongitude(time);
  const clock = method === "apparent_iae_p03" ? terrestrialTimeForCivilEphemeris(time) : time;
  const tropical = Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body[body], clock, true)).elon;
  if (method === "apparent_iae_p03") return apparentTropicalToMeanLahiri(tropical, clock);
  return tropicalToSidereal(tropical, julianDay);
}

export function calculatePlanetMotion(planet: PlanetName, time: Astronomy.AstroTime, julianDay: number, method: PhysicalLongitudeMethod = "historical_nonlunar", moonLongitude: LunarLongitude = lahiriMoonLongitude) {
  return estimateSiderealMotion(days => {
    const day = julianDay + days;
    if (planet === "Rahu" || planet === "Ketu") {
      return normalizeDegrees(meanRahuLongitude(day) + (planet === "Ketu" ? 180 : 0));
    }
    const sampleTime = Astronomy.MakeTime(new Date(time.date.getTime() + days * 86_400_000));
    return siderealLongitude(planet, sampleTime, day, method, moonLongitude);
  });
}

export function calculateAscendant(julianDay: number, latitude: number, longitude: number) {
  const lst = localSiderealTimeDegrees(julianDay, longitude);
  const epsilon = degToRad(23.439291 - 0.00000036 * (julianDay - 2451545.0));
  const phi = degToRad(latitude);
  const theta = degToRad(lst);
  const descendant = radToDeg(Math.atan2(-Math.cos(theta), Math.sin(theta) * Math.cos(epsilon) + Math.tan(phi) * Math.sin(epsilon)));
  return tropicalToSidereal(normalizeDegrees(descendant + 180), julianDay);
}

function meanRahuLongitude(julianDay: number) {
  const t = (julianDay - 2451545.0) / 36525;
  const tropicalNode = 125.04455501 - 1934.1361849 * t + 0.0020762 * t * t + (t * t * t) / 467410 - (t * t * t * t) / 60616000;
  return tropicalToSidereal(normalizeDegrees(tropicalNode), julianDay);
}

function degToRad(value: number) {
  return (value * Math.PI) / 180;
}

function radToDeg(value: number) {
  return (value * 180) / Math.PI;
}
