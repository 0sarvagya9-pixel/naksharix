import { lunarPhaseGuide, lunarPhaseIds } from "../seo-lunar-phases";
import { seasonalPaths } from "../seo-seasonal";
import { answerAnchor } from "./answer-anchor";
import { moonPhaseLabels } from "./moon-phase-labels";
import { normalizeSearchTerm } from "./public-search";

export function moonPhaseAnswers(query: string, requestedLocale: string, preview: boolean) {
  const locale = requestedLocale === "hinglish" ? "en" : requestedLocale;
  if (locale !== "en" && locale !== "hi" && !preview) return [];
  const labels = moonPhaseLabels[locale];
  if (!labels) return [];
  const term = normalizeSearchTerm(query);
  const phase = lunarPhaseIds.find(id => {
    const label = labels[id];
    if (label !== undefined && normalizeSearchTerm(label) === term) return true;
    return (locale === "hi" || locale === "en")
      && normalizeSearchTerm(lunarPhaseGuide[id][locale].heading) === term;
  });
  if (!phase) return [];
  const language = locale === "hi" ? "hi" : "en";
  const { heading, answer } = lunarPhaseGuide[phase][language];
  const path = seasonalPaths.festivals[language];
  return [{ heading, answer, locale: language, path, href: path + "#" + answerAnchor(heading) }];
}
