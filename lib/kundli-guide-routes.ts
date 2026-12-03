export const kundliGuideLanguages = ["en", "hi", "mr", "bn", "es", "fr"] as const;
export type KundliGuideLanguage = typeof kundliGuideLanguages[number];
export function kundliGuidePath(locale: KundliGuideLanguage): string {
  return locale === "en" ? "/learn/kundli-explained" : `/${locale}/learn/kundli-explained`;
}

/** Indexable guide translations: other completed drafts await independent native review. */
export const indexableKundliGuideLanguages = ["en", "hi"] as const;
export function isIndexableKundliGuideLanguage(locale: string): boolean {
  return indexableKundliGuideLanguages.some((candidate) => candidate === locale);
}
