import { editorialRevision } from "@/lib/seo-revisions";
import { MetadataRoute } from "next";
import { isAiAstrologerReady } from "@/lib/ai/feature-status";
import { env } from "@/lib/env";
import { blogCategories, blogPosts } from "@/lib/blog-content";
import { growthPages } from "@/lib/growth-pages";
import { isOrderableShopProduct, manualReports } from "@/lib/manual-catalogue";
import { getShopCatalogue } from "@/lib/shop/catalogue-store";
import { zodiacSigns } from "@/lib/zodiac";
import { publishedSeoAlternates } from "@/lib/seo-localization";
import { canonicalSeoOrigin } from "@/lib/seo-origin";
import { indexableKundliGuideLanguages, kundliGuidePath } from "@/lib/kundli-education";
import { getPujaLaunchState } from "@/lib/puja/launch-readiness";
import { isCuratedPujaGuide } from "@/lib/puja/curated-guides";
import { findKumbhEvent } from "@/lib/puja/service-catalogue";

// Use the running site’s canonical origin and current publication settings.
export const dynamic = "force-dynamic";

// Paused Puja booking/detail pages intentionally return noindex or redirect to the
// Coming Soon notice. They must not be offered as indexable sitemap entries.
const staticRoutes = [
  "",
  "/hi",
  "/hi/aaj-ka-rashifal",
  "/hi/kundli-milan",
  "/hi/free-kundli",
  "/about",
  "/hi/about",
  "/contact",
  "/partnerships",
  "/faq",
  "/privacy-policy",
  "/terms-and-conditions",
  "/disclaimer",
  "/refund-policy",
  "/delivery-policy",
  "/astrology",
  "/calculators",
  "/free-calculators",
  "/free-calculators/dasha-calculator",
  "/free-calculators/nakshatra-calculator",
  "/free-calculators/moon-sign-calculator",
  "/free-calculators/lagna-calculator",
  "/free-calculators/manglik-calculator",
  "/free-calculators/yoga-calculator",
  "/free-calculators/vehicle-number-calculator",
  "/free-calculators/mobile-number-calculator",
  "/free-calculators/name-number-calculator",
  "/free-calculators/lo-shu-grid-calculator",
  "/free-calculators/destiny-number-calculator",
  "/free-calculators/personality-number-calculator",
  "/free-calculators/guna-milan-calculator",
  "/free-calculators/nadi-dosha-calculator",
  "/free-calculators/bhakoot-calculator",
  "/free-calculators/marriage-suitability-calculator",
  "/free-kundli",
  "/kundli-matching",
  "/horoscope",
  "/daily-horoscope",
  "/weekly-horoscope",
  "/monthly-horoscope",
  "/weekly-love-horoscope",
  "/yearly-horoscope",
  "/yearly-horoscope-2027",
  "/hi/yearly-horoscope-2027",
  "/chinese-horoscope-2026",
  "/numerology-monthly-horoscope",
  "/panchang",
  "/transits",
  "/love-compatibility",
  "/career-astrology",
  "/marriage-astrology",
  "/nakshatra",
  "/festival-calendar",
  "/hi/festival-calendar",
  "/kumbh-mela-2027",
  "/hi/kumbh-mela-2027",
  "/grahan-2027",
  "/hi/grahan-2027",
  "/shubh-muhurat",
  "/kundli",
  "/astrologers",
  "/join-astrologer",
  "/consultation",
  "/puja-calendar",
  "/learn",
  "/reports",
  "/shop",
  "/zodiac",
  "/matchmaking",
  "/tarot",
  "/numerology",
  "/pricing",
  "/blog"
];

type SitemapFrequency = NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;
type SitemapEntry = { route: string; priority: number; frequency: SitemapFrequency };

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [puja, catalogue] = await Promise.all([
    getPujaLaunchState(),
    getShopCatalogue().catch(() => null)
  ]);
  const shopProducts = catalogue?.storageReady ? catalogue.products.filter(isOrderableShopProduct) : [];
  const publicRoutes = isAiAstrologerReady() ? [...staticRoutes, "/ai-astrologer"] : staticRoutes;
  const routes: SitemapEntry[] = [
    ...indexableKundliGuideLanguages.map((language): SitemapEntry => ({ route: kundliGuidePath(language), priority: 0.81, frequency: "monthly" })),
    ...publicRoutes.map((route): SitemapEntry => ({
      route,
      priority: route === "" ? 1 : legalRoute(route) ? 0.5 : route === "/shop" ? 0.72 : route === "/ai-astrologer" ? 0.76 : 0.8,
      frequency: route === "" ? "daily" : legalRoute(route) ? "yearly" : "weekly"
    })),
    ...featuredAstrologerRoutes().map((route): SitemapEntry => ({ route, priority: 0.74, frequency: "weekly" })),
    // Dynamically index only verified, currently launched Puja services.
    // Paused or unsupported services are deliberately excluded.
    ...(puja.enabled ? ["/pujas", ...Object.keys(puja.offers).filter(id=>!findKumbhEvent(id)).filter(id=>isCuratedPujaGuide(id)).map(id=>"/pujas/"+id)] : [])
      .map((route): SitemapEntry => ({ route, priority: 0.69, frequency: "weekly" })),
    ...zodiacSigns.map((sign): SitemapEntry => ({ route: `/zodiac/${sign.slug}`, priority: 0.65, frequency: "monthly" })),
    ...zodiacSigns.map((sign): SitemapEntry => ({ route: `/horoscope/${sign.slug}`, priority: 0.82, frequency: "daily" })),
    // Old year-selector URL now permanently redirects to the canonical yearly page.
    ...Object.values(growthPages).filter(page => page.path !== "/yearly-horoscope-2026").map((page): SitemapEntry => ({ route: page.path, priority: 0.88, frequency: "weekly" })),
    // Repetitive Nakshatra stubs remain useful directory destinations but are
    // excluded from search pending independently authored, specific guides.
    ...manualReports.map((report): SitemapEntry => ({ route: `/reports/${report.slug}`, priority: 0.78, frequency: "weekly" })),
    ...shopProducts.map((product): SitemapEntry => ({ route: `/shop/${encodeURIComponent(product.slug)}`, priority: 0.7, frequency: "monthly" })),
    // Former thin SEO landing aliases redirect permanently to actual tools and
    // must not be advertised as separate canonical documents.
    ...blogCategories.map((category): SitemapEntry => ({ route: `/blog/category/${category.slug}`, priority: 0.76, frequency: "weekly" })),
    ...blogPosts.map((post): SitemapEntry => ({ route: `/blog/${post.slug}`, priority: 0.72, frequency: "monthly" }))
  ];

  // The static routes and growthPages registry overlap. A URL must appear
  // exactly once or search engines receive inconsistent priorities/frequencies.
  const uniqueRoutes = new Map<string, SitemapEntry>();
  for (const entry of routes) {
    if (!uniqueRoutes.has(entry.route)) uniqueRoutes.set(entry.route, entry);
  }
  const seoOrigin = canonicalSeoOrigin(env.NEXT_PUBLIC_APP_URL);
  return [...uniqueRoutes.values()].map(({ route: rawRoute, priority, frequency }) => {
    // The homepage registry uses an empty string, but hreflang looks up "/".
    const route = rawRoute || "/";
    const lastModified = editorialRevision(route);
    const languages = publishedSeoAlternates(route, seoOrigin);
    return {
      url: new URL(route, seoOrigin).toString(),
      ...(lastModified ? { lastModified } : {}),
      ...(languages ? { alternates: { languages } } : {}),
      changeFrequency: frequency,
      priority
    };
  });
}

function featuredAstrologerRoutes() {
  return [];
}

function legalRoute(route: string) {
  return [
    "/privacy-policy",
    "/terms-and-conditions",
    "/disclaimer",
    "/refund-policy",
    "/delivery-policy"
  ].includes(route);
}
