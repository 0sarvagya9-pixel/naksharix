import { kumbhGuideDates, seasonalDateLabel, seasonalPaths } from "../seo-seasonal";
import { normalizeSearchTerm } from "./public-search";

function words(value: string) {
  // Hindi readers can enter the same year in Devanagari or Western digits.
  const normalized = normalizeSearchTerm(value).replace(/[०-९]/gu, digit => String(digit.charCodeAt(0) - 0x0966));
  return normalized.split(" ").filter(Boolean);
}
const entries = kumbhGuideDates.flatMap(row => (["en", "hi"] as const).map(locale => {
  const heading = row[locale];
  const place = locale === "hi" ? row.placeHi : row.placeEn;
  const topic = locale === "hi" ? "कुंभ मेला" : "Kumbh Mela";
  const path = seasonalPaths.kumbh[locale];
  return {
    eventWords: words(heading.split(" — ")[0]),
    // Keep each location and year attached to the specific published event.
    words: new Set([...words(heading), ...words(place), ...words(topic), row.date.slice(0, 4)]),
    passage: {
      path, href: path + "#kumbh-" + row.date, locale, heading,
      answer: place + " · " + seasonalDateLabel(row.date, locale),
      source: "lib/seo-seasonal.ts",
    },
  };
}));

export function kumbhScheduleAnswers(query: string) {
  const queryWords = words(query);
  return entries.filter(entry =>
    entry.eventWords.every(word => queryWords.includes(word))
    && queryWords.every(word => entry.words.has(word))
  ).map(entry => entry.passage);
}
