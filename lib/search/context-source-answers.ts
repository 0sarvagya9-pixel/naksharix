import { tarotDisplayLocale, tarotReferenceCards } from "../astrology/tarot-reading";
import type { Locale } from "../i18n";
import { getZodiacSign, zodiacIntroduction } from "../zodiac";
import { additionalObservanceTitles } from "./additional-observance-titles";
import { contextSourceAliases, type ContextSourceAlias } from "./context-source-aliases";
import { festivalAnswers } from "./festival-answers";
import { festivalSourceAnswers } from "./festival-source-answers";
import { lunarNodeSourceAnswers } from "./lunar-node-source-answers";
import { lunarNodeSourceTitles } from "./lunar-node-source-titles";
import { nakshatraSourceAnswers } from "./nakshatra-source-answers";
import { nakshatraSourceTitles } from "./nakshatra-source-titles";
import { observanceTitles } from "./observance-titles";
import { normalizeSearchTerm } from "./public-search";
import { tarotCardAnswers } from "./tarot-card-answers";
import { tithiSourceAnswers } from "./tithi-source-answers";
import { tithiSourceTitles } from "./tithi-source-titles";

type ReferenceAnswer = {
  path: string; href: string; locale: string; heading: string; answer: string;
};
type SourceTitles = Readonly<Record<string, ReadonlyArray<readonly [string, string]>>>;

// The new source names deliberately require an explicit subject. In particular,
// ordinary words such as "Death" or "Cancer" do not establish a Tarot/zodiac
// request, and a regional festival name does not establish a local date.
const contexts: Record<ContextSourceAlias["family"], readonly string[]> = {
  "tarot-card": ["tarot", "टैरो", "टैरोट"],
  rashi: ["zodiac", "rashi", "राशि"],
  tithi: ["tithi", "तिथि"],
  nakshatra: ["nakshatra", "नक्षत्र"],
  graha: ["lunar node"],
  festival: ["india festival"],
};

function matchedOrientation(term: string, row: ContextSourceAlias) {
  const title = normalizeSearchTerm(row.sourceTitle);
  // Parse modifiers outside the entire attested title: a title may itself
  // contain a word meaning "reversed". Reject every unrelated extra token.
  const orientations = row.family === "tarot-card" ? ["", "upright", "reversed"] : [""];
  const allowedContexts = row.family === "festival" && row.target === "Jagannath Rath Yatra"
    ? ["puri festival"] : contexts[row.family];
  for (const context of allowedContexts) {
    for (const orientation of orientations) {
      const suffix = orientation ? ` ${orientation}` : "";
      if (term === `${context} ${title}${suffix}` || term === `${title} ${context}${suffix}`) return orientation;
    }
  }
  return undefined;
}

function publishedReference(
  titles: SourceTitles,
  target: string,
  read: (query: string, locale: string, preview: boolean) => ReferenceAnswer[],
  preferredLocale = "en",
) {
  const locales = [...new Set([preferredLocale, "en", ...Object.keys(titles)])];
  for (const locale of locales) {
    const title = titles[locale]?.find(([, value]) => value === target);
    if (!title) continue;
    const answer = read(title[0], locale, true)[0];
    if (answer) return answer;
  }
  return undefined;
}

/** Source identity is conditional lookup evidence, not native-copy approval or
 * proof that the unqualified base keyword is used. All additions are preview
 * only, including English/Hindi, and answers come from existing destination
 * content in its actual language. */
export function contextSourceAnswers(
  query: string,
  requestedLocale: string,
  preview: boolean,
  baseLocale?: Locale,
  previewLocale?: string,
  now?: Date,
) {
  if (!preview || !Object.hasOwn(contextSourceAliases, requestedLocale)) return [];
  const term = normalizeSearchTerm(query);
  const matches = contextSourceAliases[requestedLocale].flatMap(row => {
    const orientation = matchedOrientation(term, row);
    return orientation === undefined ? [] : [{ row, orientation }];
  });
  if (!matches.length || new Set(matches.map(({ row, orientation }) => `${row.family}:${row.target}:${orientation}`)).size !== 1) return [];
  const { row, orientation } = matches[0];
  const readerBase = baseLocale ?? (requestedLocale === "hi" || requestedLocale === "hinglish" ? requestedLocale : "en");
  const readerPreview = baseLocale === undefined ? (requestedLocale === "es" ? "es" : undefined) : previewLocale;
  let answer: ReferenceAnswer | undefined;
  if (row.family === "tarot-card") {
    const card = tarotReferenceCards(tarotDisplayLocale(readerBase, readerPreview)).find(item => item.id === `tarot-card-${row.target}`);
    if (card) [answer] = tarotCardAnswers(`tarot ${card.name} ${orientation}`, readerBase, readerPreview);
  } else if (row.family === "rashi") {
    const sign = getZodiacSign(row.target);
    if (sign) {
      const path = `/horoscope/${sign.slug}`;
      answer = { path, href: path, locale: "en", heading: `${sign.name} Zodiac`, answer: zodiacIntroduction(sign) };
    }
  } else if (row.family === "tithi") {
    answer = publishedReference(tithiSourceTitles, row.target, tithiSourceAnswers);
  } else if (row.family === "nakshatra") {
    answer = publishedReference(nakshatraSourceTitles, row.target, nakshatraSourceAnswers);
  } else if (row.family === "graha") {
    answer = publishedReference(lunarNodeSourceTitles, row.target, lunarNodeSourceAnswers);
  } else {
    const language = readerBase === "hi" ? "hi" : "en";
    answer = publishedReference(additionalObservanceTitles, row.target,
      (name, locale, enabled) => festivalSourceAnswers(name, locale, enabled, now), language)
      ?? publishedReference(observanceTitles, row.target,
        (name, locale, enabled) => festivalAnswers(name, locale, enabled, now), language);
    if (answer && row.target === "Jagannath Rath Yatra") {
      answer = { ...answer, heading: `${answer.heading} — ${answer.locale === "hi" ? "पुरी" : "Puri"}` };
    }
  }
  return answer ? [{ ...answer, sourceTitle: row.sourceTitle, sourceLocale: requestedLocale }] : [];
}
