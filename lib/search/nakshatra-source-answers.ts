import { nakshatraDirectory } from "../nakshatra/directory";
import { nakshatraSourceTitles } from "./nakshatra-source-titles";
import { normalizeSearchTerm } from "./public-search";

/** Public detail pages retain their existing noindex state. This is a direct
 * in-app reference lookup, not publication or indexing approval for the family. */
export function nakshatraSourceAnswers(query: string, requestedLocale: string, preview: boolean) {
  if (!preview && requestedLocale !== "en" && requestedLocale !== "hi") return [];
  if (!Object.hasOwn(nakshatraSourceTitles, requestedLocale)) return [];
  const normalized = normalizeSearchTerm(query);
  const matches = nakshatraSourceTitles[requestedLocale].filter(([label]) => normalizeSearchTerm(label) === normalized);
  if (!matches.length || new Set(matches.map(([, slug]) => slug)).size !== 1) return [];
  const [sourceTitle, slug] = matches[0];
  const guide = nakshatraDirectory.find(row => row.slug === slug);
  if (!guide) return [];
  const first = guide.padas[0], last = guide.padas[3];
  const path = `/nakshatra/${slug}`;
  return [{ path, href: path, locale: "en", heading: `${guide.name} Nakshatra`, sourceTitle, sourceLocale: requestedLocale,
    answer: `${guide.name} starts at ${first.start} in ${first.sign} and ends at ${last.end} in ${last.sign} in the sidereal zodiac. Its four padas divide this span into equal quarters. The starting Vimshottari Dasha lord is ${guide.lord}.`,
  }];
}
