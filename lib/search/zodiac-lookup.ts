import { normalizeSearchTerm } from "./public-search";
import { zodiacLabels } from "./zodiac-labels";

const lookup = new Map<string, Map<string, string>>();
for (const [locale, aliases] of Object.entries(zodiacLabels)) {
  const terms = new Map<string, string>();
  for (const [label, slug] of Object.entries(aliases)) {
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
