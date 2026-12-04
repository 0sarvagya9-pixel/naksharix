import { nextTwoYearsPujaCalendar } from "../puja/observances";
import { festivalHindi, seasonalDateLabel, seasonalPaths } from "../seo-seasonal";
import { additionalObservanceTitles } from "./additional-observance-titles";
import { normalizeSearchTerm } from "./public-search";

/** Exact source titles name an existing calendar entry. Regional observances
 * needing a different date are held out in the source manifest. */
export function festivalSourceAnswers(query: string, requestedLocale: string, preview: boolean, now?: Date) {
  const locale = requestedLocale === "hinglish" ? "en" : requestedLocale;
  if (locale !== "en" && locale !== "hi" && !preview) return [];
  if (!Object.hasOwn(additionalObservanceTitles, locale)) return [];
  const normalized = normalizeSearchTerm(query);
  const title = additionalObservanceTitles[locale]?.find(([label]) => normalizeSearchTerm(label) === normalized);
  if (!title) return [];
  const upcoming = nextTwoYearsPujaCalendar(now).events.find(event => event.name === title[1] ||
    (title[1] === "Ram Navami Puja" && event.name === "Ram Navami Puja (Smarta)"));
  if (!upcoming) return [];
  const language = locale === "hi" ? "hi" : "en";
  const canonicalHeading = language === "hi" ? festivalHindi[upcoming.name] : upcoming.name;
  if (!canonicalHeading) return [];
  const path = seasonalPaths.festivals[language];
  const date = seasonalDateLabel(upcoming.date, language);
  const answer = language === "hi"
    ? `भारत के संदर्भ कैलेंडर में ${canonicalHeading} की तारीख ${date} है। स्थानीय मुहूर्त के लिए अपने स्थान का पंचांग देखें।`
    : `The India-reference calendar lists ${canonicalHeading} on ${date}. Check a local Panchang for observance times at your location.`;
  return [{ heading: canonicalHeading, sourceTitle: title[0], sourceLocale: locale,
    answer, path, href: path + "#observance-" + upcoming.id, locale: language }];
}
