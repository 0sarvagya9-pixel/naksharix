import { kundliGuideLanguages, kundliGuidePath, indexableKundliGuideLanguages } from "@/lib/kundli-guide-routes";

/** Only actual, published translations may be listed as hreflang alternates. */
export const publishedSeoPairs = [
  { en: "/", hi: "/hi" },
  { en: "/free-kundli", hi: "/hi/free-kundli" },
  { en: "/kundli-matching", hi: "/hi/kundli-milan" },
  { en: "/about", hi: "/hi/about" },
  { en: "/kumbh-mela-2027", hi: "/hi/kumbh-mela-2027" },
  { en: "/festival-calendar", hi: "/hi/festival-calendar" },
  { en: "/grahan-2027", hi: "/hi/grahan-2027" },
  { en: "/yearly-horoscope-2027", hi: "/hi/yearly-horoscope-2027" }
] as const;

/** Expansion inventory; these are NOT published or advertised language pages. */
export const seoLocaleExpansion = {
  indian: ["bn", "mr", "ta", "te", "gu", "kn", "ml", "pa", "or", "as", "ur", "ne", "sa", "kok", "mai", "sd", "ks", "doi", "mni", "brx", "sat"],
  international: ["es", "fr", "de", "pt", "ar", "id", "ja", "ko", "zh", "ru", "it", "tr", "th", "vi", "sw", "nl"]
} as const;

export function publishedSeoAlternates(path: string, siteUrl: string): Record<string, string> | undefined {
  if (kundliGuideLanguages.some((language) => kundliGuidePath(language) === path)) {
    if (!indexableKundliGuideLanguages.some((language) => kundliGuidePath(language) === path)) return undefined;
    const origin = siteUrl.replace(/\/+$/, "");
    return Object.fromEntries([
      ...indexableKundliGuideLanguages.map((language) => [language, origin + kundliGuidePath(language)]),
      ["x-default", origin + kundliGuidePath("en")]
    ]);
  }
  const pair = publishedSeoPairs.find((item) => item.en === path || item.hi === path);
  if (!pair) return undefined;
  const origin = siteUrl.replace(/\/+$/, "");
  return { en: new URL(pair.en, origin).href, hi: new URL(pair.hi, origin).href, "x-default": new URL(pair.en, origin).href };
}

export function publishedDestinationForLocale(path: string, locale: "en" | "hi" | "hinglish"): string | undefined {
  if (kundliGuideLanguages.some((language) => kundliGuidePath(language) === path)) {
    return kundliGuidePath(locale === "hi" ? "hi" : "en");
  }
  const pair = publishedSeoPairs.find((item) => item.en === path || item.hi === path);
  return pair ? (locale === "hi" ? pair.hi : pair.en) : undefined;
}
