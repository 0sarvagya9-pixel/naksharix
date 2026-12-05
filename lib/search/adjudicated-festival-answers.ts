import { pujaEducationalReferences } from "../puja/educational-reference";
import { normalizeSearchTerm } from "./public-search";

/** Public aliases with conflicting historic entity associations, adjudicated
 * against independent primary references. They select an undated explanation.
 * Raw evidence is retained in docs/seo-adjudicated-festival-sources.json.
 * These source identities do not assert native-language publication approval. */
export const adjudicatedFestivalTitles: Readonly<Record<string, ReadonlyArray<readonly [string, string]>>> = {
  ml: [["ജന്മാഷ്ടമി", "janmashtami"]],
  sa: [["होली", "holi"]],
};

export function adjudicatedFestivalAnswers(query: string, requestedLocale: string, preview: boolean) {
  if (!preview || !Object.hasOwn(adjudicatedFestivalTitles, requestedLocale)) return [];
  const normalized = normalizeSearchTerm(query);
  const matches = adjudicatedFestivalTitles[requestedLocale].filter(([title]) => normalizeSearchTerm(title) === normalized);
  if (!matches.length || new Set(matches.map(([, slug]) => slug)).size !== 1) return [];
  const [sourceTitle, slug] = matches[0];
  const reference = pujaEducationalReferences.find(row => row.slug === slug);
  if (!reference) return [];
  return [{ path: "/puja-calendar", href: `/puja-calendar#${reference.id}`, locale: "en",
    heading: reference.heading, answer: reference.answer, sourceTitle, sourceLocale: requestedLocale }];
}
