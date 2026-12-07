import { tithis } from "../astrology/own-engine/panchang-lunar";
import { tithiSourceTitles } from "./tithi-source-titles";
import { normalizeSearchTerm } from "./public-search";

/** An exact, attested lunar-day name selects a cycle reference. It cannot
 * establish a festival date, local sunrise or the current Tithi. */
export function tithiSourceAnswers(query: string, requestedLocale: string, preview: boolean) {
  if (!preview && requestedLocale !== "en" && requestedLocale !== "hi") return [];
  if (!Object.hasOwn(tithiSourceTitles, requestedLocale)) return [];
  const normalized = normalizeSearchTerm(query);
  const matches = tithiSourceTitles[requestedLocale]?.filter(([name]) => normalizeSearchTerm(name) === normalized) ?? [];
  if (!matches.length || new Set(matches.map(([, slug]) => slug)).size !== 1) return [];
  const [sourceTitle, slug] = matches[0];
  const positions = tithis.flatMap((name, index) => name.toLowerCase() === slug ? [index] : []);
  if (!positions.length) return [];
  const name = tithis[positions[0]];
  const ranges = positions.map(index => `${index < 15 ? "Shukla Paksha (waxing)" : "Krishna Paksha (waning)"}: ${index * 12}°–${(index + 1) * 12}°`).join("; ");
  return [{
    path: "/panchang", href: `/panchang#panchang-tithi-${slug}`, locale: "en", heading: `${name} — Tithi reference`,
    sourceTitle, sourceLocale: requestedLocale,
    answer: `${name} is a lunar day measured by the Moon's longitude ahead of the Sun. ${ranges}. Each interval includes its start and ends when the next Tithi begins. Use the Panchang for your date and location to check the local Tithi.`,
  }];
}
