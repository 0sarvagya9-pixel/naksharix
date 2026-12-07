import { pujaEducationalReferences } from "../puja/educational-reference";
import { pujaSourceTitles } from "./puja-source-titles";
import { normalizeSearchTerm } from "./public-search";

/** Exact titles select educational descriptions, never a calendar date or a
 * commercial Puja. Non-core titles remain inside the locale-preview gate. */
export function pujaSourceAnswers(query: string, requestedLocale: string, preview: boolean) {
  if (!preview && requestedLocale !== "en" && requestedLocale !== "hi") return [];
  const normalized = normalizeSearchTerm(query);
  const sourceMatches = Object.hasOwn(pujaSourceTitles, requestedLocale)
    ? pujaSourceTitles[requestedLocale].filter(([title]) => normalizeSearchTerm(title) === normalized)
    : [];
  if (new Set(sourceMatches.map(([, slug]) => slug)).size > 1) return [];
  const source = sourceMatches[0];
  const reference = source
    ? pujaEducationalReferences.find(row => row.slug === source[1])
    : requestedLocale === "en"
      ? pujaEducationalReferences.find(row => row.names.some(name => normalizeSearchTerm(name) === normalized))
      : undefined;
  if (!reference) return [];
  return [{
    path: "/puja-calendar", href: `/puja-calendar#${reference.id}`, locale: "en",
    heading: reference.heading, answer: reference.answer,
    ...(source ? { sourceTitle: source[0], sourceLocale: requestedLocale } : {})
  }];
}
