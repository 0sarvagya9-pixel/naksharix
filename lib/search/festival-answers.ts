import { festivalGuide } from "../seo-festival-guide";
import { nextTwoYearsPujaCalendar } from "../puja/observances";
import { observanceTitles } from "./observance-titles";
import { festivalHindi, seasonalDateLabel, seasonalPaths } from "../seo-seasonal";
import { festivalLabels } from "./festival-labels";
import { normalizeSearchTerm } from "./public-search";

export function festivalAnswers(query: string, requestedLocale: string, preview: boolean, now?: Date) {
  const locale = requestedLocale === "hinglish" ? "en" : requestedLocale;
  if (locale !== "en" && locale !== "hi" && !preview) return [];
  const terms = festivalLabels[locale];
  const normalized = normalizeSearchTerm(query);
  const match = terms?.find(([name]) => normalizeSearchTerm(name) === normalized);
  const language = locale === "hi" ? "hi" : "en";
  const path = seasonalPaths.festivals[language];
  if (match) {
    const key = match[1];
    return [{ ...festivalGuide[key][language], path, href: path + "#festival-" + key, locale: language }];
  }

  const title = observanceTitles[locale]?.find(([label]) => normalizeSearchTerm(label) === normalized);
  if (!title) return [];
  const upcoming = nextTwoYearsPujaCalendar(now).events.find(event => event.name === title[1]);
  if (!upcoming) return [];
  const heading = language === "hi" ? festivalHindi[upcoming.name] : upcoming.name;
  if (!heading) return [];
  const date = seasonalDateLabel(upcoming.date, language);
  const answer = language === "hi"
    ? `भारत के संदर्भ कैलेंडर में ${heading} की तारीख ${date} है। स्थानीय मुहूर्त के लिए अपने स्थान का पंचांग देखें।`
    : `The India-reference calendar lists ${heading} on ${date}. Check a local Panchang for observance times at your location.`;
  return [{ heading, answer, path, href: path + "#observance-" + upcoming.id, locale: language }];
}
