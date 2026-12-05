import { drekkanaReference } from "../astrology/drekkana-reference";
import { drekkanaSourceTitles } from "./drekkana-source-titles";
import { normalizeSearchTerm } from "./public-search";

/** Source-attested Drekkana names select a method explanation. Bare "decan"
 * and requests for personal charts are not treated as equivalent. */
export function drekkanaSourceAnswers(query: string, requestedLocale: string, preview: boolean) {
  if (!preview && requestedLocale !== "en") return [];
  if (!Object.hasOwn(drekkanaSourceTitles, requestedLocale)) return [];
  const normalized = normalizeSearchTerm(query);
  const sourceTitle = drekkanaSourceTitles[requestedLocale].find(title => normalizeSearchTerm(title) === normalized);
  if (!sourceTitle) return [];
  return [{
    path: "/learn", href: `/learn#${drekkanaReference.id}`, locale: "en",
    heading: drekkanaReference.heading, answer: drekkanaReference.answer,
    sourceTitle, sourceLocale: requestedLocale
  }];
}
