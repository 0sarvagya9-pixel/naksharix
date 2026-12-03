/** Search only explicitly supplied public content. No account or order data. */
export type SearchLocale = "en" | "hi" | "hinglish";
export type SearchText = Record<SearchLocale, string>;
export type PublicSearchEntry = {
  entityId?: string;
  textLanguage?: "en" | "hi" | "hi-Latn";
  href: string;
  title: SearchText;
  description: SearchText;
  category: "tool" | "report" | "product" | "article";
  keywords?: readonly string[];
  // Only named interactive tools opt into access qualifiers. Price language
  // requires the public tool to explicitly describe itself as free.
  calculator?: { names: readonly string[]; free?: true };
};

export function readSearchQuery(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] ?? "" : value ?? "").trim().slice(0, 160);
}

export function normalizeSearchTerm(value: string) {
  // Keep combining marks: stripping them changes Hindi words and breaks matches.
  return value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, " ").trim();
}

export function searchPublicEntries(entries: readonly PublicSearchEntry[], query: string, locale: SearchLocale, verifiedPaths?: ReadonlySet<string>) {
  const normalized = normalizeSearchTerm(readSearchQuery(query));
  const terms = normalized.split(/\s+/u).filter(Boolean);
  if (!terms.length) return [];
  const calculatorName = normalized.replace(/^(?:(?:free|online) )+/u, "").replace(/(?: (?:for free|online))+$/u, "");
  const hasAccessQualifier = calculatorName !== normalized;
  return entries.map((entry, index) => {
    const title = normalizeSearchTerm(entry.title[locale]);
    const allTitles = normalizeSearchTerm(Object.values(entry.title).join(" "));
    const haystack = normalizeSearchTerm([allTitles, ...Object.values(entry.description), ...(entry.keywords ?? [])].join(" "));
    const placed = verifiedPaths?.has(entry.href);
    const namedCalculator = hasAccessQualifier && entry.calculator?.names.includes(calculatorName)
      && (!terms.includes("free") || entry.calculator.free);
    if (!placed && !namedCalculator && !terms.every(term => haystack.includes(term))) return null;
    const exactAlias = placed || entry.keywords?.some(term => normalizeSearchTerm(term) === normalized);
    const score = (title === normalized ? 100 : namedCalculator ? 80 : exactAlias ? 50 : 0) + (title.startsWith(normalized) ? 30 : 0)
      + terms.reduce((sum, term) => sum + (title.includes(term) ? 5 : allTitles.includes(term) ? 3 : 1), 0);
    return { entry, score, index };
  }).filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => b.score - a.score || a.index - b.index).map(item => item.entry);
}

export const searchCopy = {
  en: {
    title: "Search Naksharix", label: "What are you looking for?", placeholder: "Kundli, Rudraksha, numerology…", submit: "Search",
    intro: "Search public tools, report topics, shop products and educational articles.", popular: "Popular tools",
    found: (count: number, query: string) => `${count} results for “${query}”`,
    empty: "No matching results. Try another word, a product name or a broader topic.",
    unavailable: "Shop products are temporarily unavailable in search. Tools, reports and articles are still included.",
    categories: { tool: "Tool", report: "Report", product: "Shop product", article: "Article" }
  },
  hi: {
    title: "नक्षरिक्स पर खोजें", label: "आप क्या खोज रहे हैं?", placeholder: "कुंडली, रुद्राक्ष, अंक ज्योतिष…", submit: "खोजें",
    intro: "सार्वजनिक टूल, रिपोर्ट के विषय, दुकान के उत्पाद और जानकारी वाले लेख खोजें।", popular: "लोकप्रिय टूल",
    found: (count: number, query: string) => `“${query}” के लिए ${count} परिणाम`,
    empty: "कोई परिणाम नहीं मिला। दूसरा शब्द, उत्पाद का नाम या कोई व्यापक विषय आज़माएँ।",
    unavailable: "दुकान के उत्पाद अभी खोज में उपलब्ध नहीं हैं। टूल, रिपोर्ट और लेख के परिणाम उपलब्ध हैं।",
    categories: { tool: "टूल", report: "रिपोर्ट", product: "दुकान का उत्पाद", article: "लेख" }
  },
  hinglish: {
    title: "Naksharix par search karein", label: "Aap kya dhoondh rahe hain?", placeholder: "Kundli, Rudraksha, numerology…", submit: "Search karein",
    intro: "Public tools, report topics, shop products aur educational articles search karein.", popular: "Popular tools",
    found: (count: number, query: string) => `“${query}” ke liye ${count} results`,
    empty: "Koi result nahi mila. Doosra word, product ka naam ya broader topic try karein.",
    unavailable: "Shop products abhi search mein available nahi hain. Tools, reports aur articles ke results available hain.",
    categories: { tool: "Tool", report: "Report", product: "Shop product", article: "Article" }
  }
};
