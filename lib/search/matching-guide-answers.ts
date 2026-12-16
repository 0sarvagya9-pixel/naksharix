import { matchingGuideQuestions } from "@/lib/growth-pages";
import { answerAnchor } from "./answer-anchor";
import { normalizeSearchTerm, readSearchQuery } from "./public-search";

type MatchingContext = keyof typeof matchingGuideQuestions;

// Match a complete, bounded request for the concepts explained on the page.
// A lone "gun", "patrika" or "lagna" has other meanings. Names, scores,
// birth details, date selection and unconsumed qualifiers are not inferred.
const guna = "(?:guna? milan|ashtakoota?|kundli matching|kundali matching)";
const contextPatterns: [MatchingContext, RegExp][] = [
  ["panchang", new RegExp(`^(?:panchang ${guna}(?: chart| guide)?|(?:panchang (?:and|versus|vs) ${guna}|${guna} (?:and|versus|vs) panchang))$`, "u")],
  ["lagna", new RegExp(`^(?:(?:lagna|ascendant) ${guna}(?: guide)?|(?:lagna|ascendant) (?:and|versus|vs) ${guna}|${guna} (?:and|versus|vs) (?:lagna|ascendant))$`, "u")],
  ["patrika", new RegExp(`^(?:(?:janma |janam )?patrika (?:${guna}|matching)(?: guide)?|${guna} (?:and|using) (?:janma |janam )?patrika)$`, "u")],
  ["birthCharts", /^(?:(?:boy and girl|bride and groom|couple) (?:horoscope|chart|kundli|kundali) matching|compare (?:two|both) birth charts)(?: online)?$/u],
];

export function matchingGuideAnswers(query: string) {
  // Unlike a general search box, this resolver must not admit a valid prefix
  // whose trailing request was dropped by the UI length limit.
  if (query.trim().length > 160) return [];
  const normalized = normalizeSearchTerm(readSearchQuery(query));
  const matches = contextPatterns.filter(([, pattern]) => pattern.test(normalized));
  if (matches.length !== 1) return [];
  const [key] = matches[0];
  const { question: heading, answer } = matchingGuideQuestions[key];
  const path = "/kundli-matching";
  return [{ path, href: path + "#" + answerAnchor(heading), locale: "en", heading, answer, source: "lib/growth-pages.ts" }];
}
