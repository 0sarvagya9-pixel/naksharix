import { blogPosts, chartTermExamples } from "@/lib/blog-content";
import { growthPages } from "@/lib/growth-pages";
import { indexableKundliGuideLanguages, kundliEducation, kundliGuideFaq, kundliGuidePath } from "@/lib/kundli-education";
import { seasonalCopy } from "@/lib/seo-seasonal-copy";
import { seasonalPaths } from "@/lib/seo-seasonal";
import { panchangQuestions } from "@/lib/astrology/panchang-questions";
import { yogaReference } from "@/lib/astrology/yoga-reference";
import { ashtakootaReference } from "@/lib/matching/ashtakoota-reference";
import { kumbhScheduleAnswers } from "./kumbh-schedule";
import { matchingGuideAnswers } from "./matching-guide-answers";
import { kundliGuideAnswers } from "./kundli-guide-answers";
import { reportGuideAnswers } from "./report-guide-answers";
import { answerAnchor } from "./answer-anchor";
import { normalizeSearchTerm } from "./public-search";

type Passage = { path: string; locale: string; heading: string; answer: string; source: string };
export const renderedGrowthGuideKeys = ["free-kundli", "kundli-matching", "marriage-astrology", "career-astrology", "love-compatibility"] as const;

function collectPassages() {
  const passages: Passage[] = [];
  function record(path: string, locale: string, heading: string, answer: string, source: string) {
    passages.push({ path, locale, heading, answer, source });
  }
  for (const post of blogPosts) {
    for (const { heading, paragraphs } of post.sections) {
      record("/blog/" + post.slug, "en", heading, paragraphs[0], "lib/blog-content.ts");
    }
  }
  for (const example of chartTermExamples) {
    record("/blog/" + example.slug, "en", example.heading, example.answer, "lib/blog-content.ts");
  }
  for (const key of renderedGrowthGuideKeys) {
    const page = growthPages[key];
    for (const { question, answer } of page.faqs) record(page.path, "en", question, answer, "lib/growth-pages.ts");
    for (const { heading, body } of page.sections ?? []) record(page.path, "en", heading, body, "lib/growth-pages.ts");
  }
  for (const locale of indexableKundliGuideLanguages) {
    const guide = kundliEducation[locale];
    for (const [heading, body] of [...guide.sections, ...kundliGuideFaq(locale)]) {
      record(kundliGuidePath(locale), locale, heading, body, "lib/kundli-education.ts");
    }
  }
  for (const key of Object.keys(seasonalPaths) as (keyof typeof seasonalPaths)[]) {
    for (const locale of ["en", "hi"] as const) {
      for (const [heading, body] of seasonalCopy[key][locale].sections) {
        record(seasonalPaths[key][locale], locale, heading, body, "lib/seo-seasonal-copy.ts");
      }
    }
  }
  for (const { heading, answer } of panchangQuestions) {
    record("/panchang", "en", heading, answer, "app/panchang/page.tsx");
  }
  for (const { heading, answer } of yogaReference) {
    record("/free-calculators/yoga-calculator", "en", heading, answer, "lib/astrology/yoga-reference.ts");
  }
  for (const { heading, answer } of ashtakootaReference) {
    record("/kundli-matching", "en", heading, answer, "lib/matching/ashtakoota-reference.ts");
  }
  return passages;
}

export const indexedPassages = collectPassages();

// Exact, normalized matching keeps generic words in long questions from surfacing
// unrelated passages. The page's ordinary catalogue search still handles broad queries.
const byTerm = new Map<string, Passage[]>();
const targetIds = new Set<string>();
for (const entry of indexedPassages) {
  const term = normalizeSearchTerm(entry.heading);
  const target = entry.path + "#" + answerAnchor(entry.heading);
  if (targetIds.has(target)) throw new Error("Duplicate answer heading at " + target);
  targetIds.add(target);
  const rows = byTerm.get(term) ?? [];
  rows.push(entry);
  byTerm.set(term, rows);
}

export function searchAnswerPassages(query: string) {
  const normalized = normalizeSearchTerm(query);
  // Match a known chart concept only when the reader asks for an explanation.
  // Plain names still use ordinary search, including the calculator entries.
  const birthDateRequest = /^(lagna(?: rashi)?|ascendant|rising sign) by (?:birth date|date of birth)(?: alone)?$/u.exec(normalized);
  const concept = birthDateRequest?.[1] ?? normalized.replace(/^(?:what (?:is|are)|explain|definition of|meaning of) (?:the )?/u, "")
    .replace(/ (?:in english|meaning|definition|explained|explanation|(?:in )?(?:vedic )?astrology)$/u, "");
  const example = concept !== normalized ? chartTermExamples.find(row => row.terms.includes(concept)) : undefined;
  const heading = example ? normalizeSearchTerm(example.heading) : normalized;
  const exact = (byTerm.get(normalized) ?? byTerm.get(heading) ?? []).map(passage => ({
    ...passage, href: passage.path + "#" + answerAnchor(passage.heading),
  }));
  return [...exact, ...kumbhScheduleAnswers(query), ...matchingGuideAnswers(query), ...kundliGuideAnswers(query), ...reportGuideAnswers(query)];
}
