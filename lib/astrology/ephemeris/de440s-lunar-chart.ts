import "server-only";
import { brotliDecompressSync } from "node:zlib";
import { EclipticGeoMoon, type AstroTime } from "astronomy-engine";
import grid from "@/fixtures/astrology/jpl-de440s-lunar-corrections.json";
import { apparentTropicalToMeanLahiri, terrestrialTimeForCivilEphemeris } from "../own-engine/lahiri-reference";
import { normalizeBirthDate, normalizeDegrees } from "../own-engine/time";
import { calculateInternalChart, type InternalChartInput } from "../premium-engine/chart";

let offsets: Int16Array | undefined;

function offsetTable(): Int16Array {
  if (offsets) return offsets;
  const encoded = brotliDecompressSync(Buffer.from(grid.secondDifferences, "base64"));
  if (encoded.length !== grid.samples * 2) throw Error("Incomplete DE440s lunar correction table.");
  const values = new Int16Array(grid.samples);
  let difference = 0;
  let value = 0;
  for (let i = 0; i < values.length; i++) {
    difference += encoded.readInt16LE(i * 2);
    value += difference;
    values[i] = value;
  }
  offsets = values;
  return values;
}

function de440sMoonLongitude(time: AstroTime): number {
  const terrestrial = terrestrialTimeForCivilEphemeris(time);
  const index = (2451545 + terrestrial.tt - grid.firstTtJulianDay) / grid.stepDays;
  const i = Math.floor(index);
  if (i < 1 || i + 2 >= grid.samples) throw RangeError("DE440s lunar correction is outside its tabulated dates.");
  const values = offsetTable();
  const t = index - i;
  const a = values[i - 1], b = values[i], c = values[i + 1], d = values[i + 2];
  // Uniform cubic Hermite interpolation with central-difference tangents.
  const offset = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  const baseline = apparentTropicalToMeanLahiri(EclipticGeoMoon(terrestrial).lon, terrestrial);
  return normalizeDegrees(baseline + offset / 3600000);
}

/** Offline qualification provider. The default chart and public provider selection use their existing method. */
export function calculateDe440sLunarChart(input: InternalChartInput) {
  if (input.ayanamsa && input.ayanamsa !== "lahiri") throw RangeError("DE440s lunar qualification requires Lahiri.");
  const chart = calculateInternalChart(input, de440sMoonLongitude);
  const year = Number(normalizeBirthDate(chart.normalizedInput.dateOfBirth).slice(0, 4));
  if (year < 1900 || year > 2099) throw RangeError("DE440s lunar qualification supports civil years 1900 through 2099.");
  chart.metadata.calculationMode += "_de440s_lunar_grid";
  chart.metadata.limitations = [
    "The lunar longitude and derived fields use a six-hour geocentric apparent DE440s correction table. Other bodies retain the selected chart method.",
    ...chart.metadata.limitations
  ];
  return chart;
}
