import type { Metadata } from "next";
import Link from "next/link";
import { cookies, headers } from "next/headers";
import { Search } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Section } from "@/components/section";
import { seo } from "@/lib/seo";
import { resolveRegionalLanguage } from "@/lib/global-languages.mjs";
import sitemap from "@/app/sitemap";
import { publishedSearchEntries, searchPublishedDocuments, verifiedSearchDocuments } from "@/lib/search/verified-placements";
import { getShopCatalogue } from "@/lib/shop/catalogue-store";
import { publicSearchCatalogue, publicSearchTools } from "@/lib/search/public-catalogue";
import { resolveCoreLanguagePreview } from "@/lib/localization/preview";
import { languagePreviewEnabled } from "@/lib/localization/preview-availability";
import { moonPhaseAnswers } from "@/lib/search/moon-phase-answers";
import { tarotCardAnswers } from "@/lib/search/tarot-card-answers";
import { tarotSourceAnswers } from "@/lib/search/tarot-source-answers";
import { festivalSourceAnswers } from "@/lib/search/festival-source-answers";
import { tithiSourceAnswers } from "@/lib/search/tithi-source-answers";
import { lunarNodeSourceAnswers } from "@/lib/search/lunar-node-source-answers";
import { nakshatraSourceAnswers } from "@/lib/search/nakshatra-source-answers";
import { pujaSourceAnswers } from "@/lib/search/puja-source-answers";
import { drekkanaSourceAnswers } from "@/lib/search/drekkana-source-answers";
import { adjudicatedFestivalAnswers } from "@/lib/search/adjudicated-festival-answers";
import { sourceReferenceAnswers } from "@/lib/search/source-reference-answers";
import { redirectSourceAnswers } from "@/lib/search/redirect-source-answers";
import { contextSourceAnswers } from "@/lib/search/context-source-answers";
import { datedPanchangAnswers } from "@/lib/search/dated-panchang";
import { festivalAnswers } from "@/lib/search/festival-answers";
import { zodiacSearchPath } from "@/lib/search/zodiac-lookup";
import { translatedSearchPreview } from "@/lib/search/preview-answers";
import { matchingInputAnswers } from "@/components/public-reading-guide";
import { searchAnswerPassages } from "@/lib/search/answer-passages";
import { measuredNavigationPath } from "@/lib/search/measured-navigation";
import { readSearchQuery, searchCopy, searchPublicEntries } from "@/lib/search/public-search";

export const metadata: Metadata = {
  ...seo({ title: "Search Naksharix Astrology Tools", description: "Search public astrology tools, reports, spiritual products and educational articles.", path: "/search" }),
  robots: { index: false, follow: true }
};

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const [params, cookieStore, requestHeaders] = await Promise.all([searchParams, cookies(), headers()]);
  const { active: locale, suggested, hasPreference } = resolveRegionalLanguage({
    saved: cookieStore.get("naksharix-language")?.value,
    acceptLanguage: requestHeaders.get("accept-language"),
    country: requestHeaders.get("x-vercel-ip-country"),
    region: requestHeaders.get("x-vercel-ip-country-region"),
  });
  const copy = searchCopy[locale];
  const query = readSearchQuery(params.q);
  const previewEnabled = languagePreviewEnabled();
  const { preview } = resolveCoreLanguagePreview({
    enabled: previewEnabled, dedicated: false, hasPreference, suggested,
    savedPreview: cookieStore.get("naksharix-preview-language")?.value,
  });
  const searchLanguage = previewEnabled ? preview?.code ?? suggested : locale;
  const localAnswers = [...datedPanchangAnswers(query, searchLanguage, previewEnabled),
    ...contextSourceAnswers(query, searchLanguage, previewEnabled, locale, preview?.code),
    ...tarotCardAnswers(query, locale, preview?.code), ...searchAnswerPassages(query), ...matchingInputAnswers(query, locale),
    ...moonPhaseAnswers(query, searchLanguage, previewEnabled), ...festivalAnswers(query, searchLanguage, previewEnabled),
    ...tarotSourceAnswers(query, searchLanguage, previewEnabled, locale, preview?.code), ...festivalSourceAnswers(query, searchLanguage, previewEnabled),
    ...sourceReferenceAnswers(tithiSourceAnswers, query, searchLanguage, previewEnabled),
    ...sourceReferenceAnswers(lunarNodeSourceAnswers, query, searchLanguage, previewEnabled),
    ...sourceReferenceAnswers(nakshatraSourceAnswers, query, searchLanguage, previewEnabled),
    ...sourceReferenceAnswers(pujaSourceAnswers, query, searchLanguage, previewEnabled),
    ...sourceReferenceAnswers(drekkanaSourceAnswers, query, searchLanguage, previewEnabled),
    ...adjudicatedFestivalAnswers(query, searchLanguage, previewEnabled),
    ...redirectSourceAnswers(query, searchLanguage, previewEnabled, locale, preview?.code)]
    .filter((answer, index, all) => all.findIndex(other => other.href === answer.href) === index);
  const [catalogue, placements, translated] = query ? await Promise.all([
    getShopCatalogue().catch(() => ({ products: [], storageReady: false })),
    verifiedSearchDocuments(query, locale),
    localAnswers.length ? null : translatedSearchPreview(query, searchLanguage),
  ]) : [null, [], null];
  const getPublicPaths = async () => new Set((await sitemap()).map(entry => new URL(entry.url).pathname));
  const entries = query ? await publishedSearchEntries(
    publicSearchCatalogue(catalogue?.storageReady ? catalogue.products : []), placements,
    getPublicPaths,
  ) : [];
  const placedPaths = new Set(placements.map(row => row.path));
  const observedPath = measuredNavigationPath(query);
  if (observedPath) placedPaths.add(observedPath);
  const zodiacPath = zodiacSearchPath(query, searchLanguage, previewEnabled);
  if (zodiacPath) placedPaths.add(zodiacPath);
  if (translated?.cataloguePath) placedPaths.add(translated.cataloguePath);
  const passages = localAnswers.length ? localAnswers : translated?.answers ?? [];
  const answeredPaths = new Set(passages.map(passage => passage.path));
  let results = query ? searchPublicEntries(entries, query, locale, placedPaths).filter(entry => !answeredPaths.has(entry.href)) : publicSearchTools.slice(0, 6);
  if (query && !results.length && !passages.length) {
    results = await searchPublishedDocuments(query, locale, entries, getPublicPaths);
  }
  return (
    <div className="star-field">
      <Section>
        <p className="nx-accent-copy text-sm font-semibold uppercase tracking-[0.22em]">{copy.submit}</p>
        <h1 className="mt-3 font-cinzel text-4xl font-black">{copy.title}</h1>
        <p className="mt-4 max-w-3xl naksh-muted-text">{copy.intro}</p>
        <form action="/search" method="get" role="search" aria-label={copy.title} className="mt-7 max-w-3xl">
          <label htmlFor="site-search-query" className="block font-semibold">{copy.label}</label>
          <div className="mt-2 flex flex-wrap gap-3">
            <input id="site-search-query" type="search" name="q" defaultValue={query} maxLength={160} placeholder={copy.placeholder} className="min-h-12 min-w-0 flex-1 rounded-xl border border-current bg-transparent px-4" />
            <button type="submit" className="min-h-12 rounded-xl bg-[#70283d] px-6 py-3 font-semibold text-white">{copy.submit}</button>
          </div>
        </form>
        <h2 className="mt-8 text-xl font-semibold" role="status">{query ? copy.found(results.length + passages.length, query) : copy.popular}</h2>
        {catalogue && !catalogue.storageReady ? <p role="note" className="mt-3 naksh-muted-text">{copy.unavailable}</p> : null}
        {query && results.length + passages.length === 0 ? <p className="mt-4 naksh-muted-text">{copy.empty}</p> : null}
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-search-results>
          {passages.map(passage => (
            <Link key={passage.href} href={passage.href} lang={passage.locale}>
              <Card className="glass h-full transition hover:border-[#D4AF37]/55">
                <CardHeader><CardTitle className="font-cinzel">{passage.heading}</CardTitle>
                  {"sourceTitle" in passage && typeof passage.sourceTitle === "string" && "sourceLocale" in passage && typeof passage.sourceLocale === "string"
                    ? <p lang={passage.sourceLocale} dir="auto" className="text-sm">{passage.sourceTitle}</p> : null}
                </CardHeader>
                <CardContent className="text-sm naksh-muted-text">{passage.answer}</CardContent>
              </Card>
            </Link>
          ))}
          {results.map(result => (
            <Link key={result.href} href={result.href} hrefLang={result.textLanguage} lang={locale === "hinglish" ? "hi-Latn" : locale}>
              <Card className="glass h-full transition hover:border-[#D4AF37]/55">
                <CardHeader>
                  <p className="nx-accent-copy text-xs font-semibold">{copy.categories[result.category]}</p>
                  <CardTitle lang={result.textLanguage} className="flex items-center gap-2 font-cinzel"><Search aria-hidden="true" className="nx-accent-copy h-4 w-4 shrink-0" />{result.title[locale]}</CardTitle>
                </CardHeader>
                <CardContent lang={result.textLanguage} className="text-sm naksh-muted-text">{result.description[locale]}</CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </Section>
    </div>
  );
}

