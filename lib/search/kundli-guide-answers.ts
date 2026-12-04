import { kundliGuideFaq, kundliGuidePath } from "../kundli-education";
import { answerAnchor } from "./answer-anchor";
import { normalizeSearchTerm } from "./public-search";

// Resolve explanatory language to the same text rendered in the public guide.
// Full-string patterns keep price, provider, date and personal-result requests
// out of a general explanation. Plain tool names still use catalogue search.
const chart = "(?:janam )?(?:kundli|kundali)";
const relationship = new RegExp(
  "^(?:(?:difference|relationship) between )?(?:" + chart + "(?: and | vs | versus | )horoscope|horoscope(?: and | vs | versus | )" + chart + ")$",
  "u",
);
const purpose = new RegExp(
  "^(?:(?:importance|role|purpose) of (?:a |the )?" + chart + "(?: in (?:vedic )?astrology)?|why is (?:a |the )?" + chart + " important(?: in (?:vedic )?astrology)?)$",
  "u",
);

export function kundliGuideAnswers(query: string) {
  const normalized = normalizeSearchTerm(query);
  const heading = relationship.test(normalized)
    ? "What does horoscope mean in a birth-chart guide?"
    : purpose.test(normalized)
      ? "Why do Vedic astrology readings start with a Kundli?"
      : undefined;
  const entry = kundliGuideFaq("en").find(([question]) => question === heading);
  if (!entry) return [];
  const path = kundliGuidePath("en");
  return [{
    path, href: path + "#" + answerAnchor(entry[0]), locale: "en",
    heading: entry[0], answer: entry[1], source: "lib/kundli-education.ts",
  }];
}
