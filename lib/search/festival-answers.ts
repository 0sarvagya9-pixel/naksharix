import { festivalGuide } from "../seo-festival-guide";
import { seasonalPaths } from "../seo-seasonal";
import { festivalLabels } from "./festival-labels";
import { normalizeSearchTerm } from "./public-search";

export function festivalAnswers(query: string, requestedLocale: string, preview: boolean) {
  const locale = requestedLocale === "hinglish" ? "en" : requestedLocale;
  if (locale !== "en" && locale !== "hi" && !preview) return [];
  const terms = festivalLabels[locale];
  if (!terms) return [];
  const normalized = normalizeSearchTerm(query);
  const match = terms.find(([name]) => normalizeSearchTerm(name) === normalized);
  if (!match) return [];
  const key = match[1];
  const language = locale === "hi" ? "hi" : "en";
  const path = seasonalPaths.festivals[language];
  return [{ ...festivalGuide[key][language], path, href: path + "#festival-" + key, locale: language }];
}
