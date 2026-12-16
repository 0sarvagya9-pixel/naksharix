import { normalizeSearchTerm } from "./public-search";
import { zodiacLabels } from "./zodiac-labels";
import { zodiacSourceTitles } from "./zodiac-source-titles";

const lookup = new Map<string, Map<string, string>>();
const localeRows = [
  ...Object.entries(zodiacLabels).map(([locale, aliases]) => [locale, Object.entries(aliases)] as const),
  ...Object.entries(zodiacSourceTitles),
];
for (const [locale, aliases] of localeRows) {
  const terms = lookup.get(locale) ?? new Map<string, string>();
  for (const [label, slug] of aliases) {
    const normalized = normalizeSearchTerm(label);
    if (terms.has(normalized) && terms.get(normalized) !== slug) {
      throw new Error("Conflicting normalized sign for locale " + locale);
    }
    terms.set(normalized, slug);
  }
  lookup.set(locale, terms);
}

export function zodiacSearchPath(query: string, requestedLocale: string, preview: boolean) {
  if (!preview && requestedLocale !== "en" && requestedLocale !== "hi") return undefined;
  const slug = lookup.get(requestedLocale)?.get(normalizeSearchTerm(query));
  return slug ? "/horoscope/" + slug : undefined;
}
