export const regionalBusinessLocales = ["bn", "mr", "fr", "es"] as const;
export type RegionalBusinessLocale = typeof regionalBusinessLocales[number];

export const businessEditionLabels: Record<RegionalBusinessLocale, string> = {
  bn: "বাংলা", mr: "मराठी", fr: "Français", es: "Español"
};

export function isRegionalBusinessLocale(code: string): code is RegionalBusinessLocale {
  return Object.hasOwn(businessEditionLabels, code);
}

const defaultDocumentTags = { en: "en-IN", hi: "hi-IN", hinglish: "hi-Latn-IN" } as const;
export type BusinessDocumentLocale = RegionalBusinessLocale | keyof typeof defaultDocumentTags;

export function isBusinessDocumentLocale(code: unknown): code is BusinessDocumentLocale {
  return typeof code === "string" && (Object.hasOwn(defaultDocumentTags, code) || isRegionalBusinessLocale(code));
}

export function businessDocumentLanguageTag(locale: BusinessDocumentLocale): string {
  return isRegionalBusinessLocale(locale) ? locale : defaultDocumentTags[locale];
}

export function businessDocumentLocaleForTag(tag: string): BusinessDocumentLocale | undefined {
  if (isRegionalBusinessLocale(tag)) return tag;
  return (Object.keys(defaultDocumentTags) as (keyof typeof defaultDocumentTags)[]).find(code => defaultDocumentTags[code] === tag);
}

export function isStudyProduct(key: unknown): boolean {
  return key === "astrology-course" || key === "astrology-workbook";
}

export function packageEditionAllowed(key: unknown, code: unknown): code is BusinessDocumentLocale {
  if (key === "business-name-numerology") return isBusinessDocumentLocale(code);
  return isStudyProduct(key) && (code === "en" || code === "hi" || code === "hinglish");
}

export function businessDocumentLabel(locale: BusinessDocumentLocale, labels: { english: string; hindi: string; hinglish: string }) {
  if (isRegionalBusinessLocale(locale)) return businessEditionLabels[locale];
  return locale === "hi" ? labels.hindi : locale === "hinglish" ? labels.hinglish : labels.english;
}
