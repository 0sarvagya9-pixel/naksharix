import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { publishedSeoPairs } from "../../lib/seo-localization";
import { indexableKundliGuideLanguages, kundliGuidePath } from "../../lib/kundli-guide-routes";
import { canonicalSeoOrigin } from "../../lib/seo-origin";

// Closed inventory of the existing published reciprocal clusters. A new
// source-registry entry requires an explicit reviewed inventory update here;
// neither a draft translation nor a language preference grants admission.
const approvedClusters = [
  { en: "/", hi: "/hi" },
  { en: "/free-kundli", hi: "/hi/free-kundli" },
  { en: "/kundli-matching", hi: "/hi/kundli-milan" },
  { en: "/about", hi: "/hi/about" },
  { en: "/kumbh-mela-2027", hi: "/hi/kumbh-mela-2027" },
  { en: "/festival-calendar", hi: "/hi/festival-calendar" },
  { en: "/grahan-2027", hi: "/hi/grahan-2027" },
  { en: "/yearly-horoscope-2027", hi: "/hi/yearly-horoscope-2027" },
  { en: "/learn/kundli-explained", hi: "/hi/learn/kundli-explained" }
] as const;
type ApprovedRoute = { locale: "en" | "hi"; path: string; cluster: { en: string; hi: string } | null };
const approvedRoutes: ApprovedRoute[] = approvedClusters.flatMap(cluster =>
  (["en", "hi"] as const).map(locale => ({ locale, path: cluster[locale], cluster }))
);
// This existing Hindi guide intentionally is not a translation of the English
// forecast (see hindiNavigationHref in main-nav). Preserve its own admission
// and metadata source, without inventing a reciprocal counterpart.
const standaloneSource = {
  path: "app/hi/aaj-ka-rashifal/page.tsx",
  sha256: "11d6588d8dba046d2c34e854f07af521eb038cb12dbf47555c3847a201c844e7"
};
const standaloneRoutes: ApprovedRoute[] = [{ locale: "hi", path: "/hi/aaj-ka-rashifal", cluster: null }];
const monitoredRoutes = [...approvedRoutes, ...standaloneRoutes];
const heldDrafts = [
  "/mr/learn/kundli-explained", "/bn/learn/kundli-explained",
  "/es/learn/kundli-explained", "/fr/learn/kundli-explained",
  "/hi/blog/kundli-matching-score", "/hi/blog/tarot-reflection"
];

test.beforeAll(async ({ request, baseURL }) => {
  expect(process.env.GLOBAL_LANGUAGE_PREVIEW, "Run this suite against the public build").not.toBe("true");
  expect(indexableKundliGuideLanguages).toEqual(["en", "hi"]);
  expect([
    ...publishedSeoPairs,
    { en: kundliGuidePath("en"), hi: kundliGuidePath("hi") }
  ], "Bind the 18-route inventory to the actual source approval registries").toEqual(approvedClusters);
  expect(new Set(approvedRoutes.map(row => row.path)).size).toBe(18);
  expect(createHash("sha256").update(readFileSync(resolve(__dirname, "../..", standaloneSource.path))).digest("hex"),
    "Bind the admitted standalone guide and its metadata to the reviewed authored source").toBe(standaloneSource.sha256);
  expect(new Set(monitoredRoutes.map(row => row.path)).size).toBe(19);
  const origin = canonicalSeoOrigin(process.env.NEXT_PUBLIC_APP_URL ?? baseURL!);
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  for (const row of monitoredRoutes) {
    expect(locations, `${row.path} must be discoverable in the real sitemap`).toContain(new URL(row.path, origin).href);
  }
  const legacyHoroscope = await request.get("/hi/daily-horoscope", { maxRedirects: 0 });
  expect(legacyHoroscope.status(), "The existing Hindi alias redirects to its admitted standalone guide").toBe(308);
  expect(new URL(legacyHoroscope.headers()["location"], baseURL).href).toBe(new URL("/hi/aaj-ka-rashifal", baseURL).href);
  expect(locations, "A redirect alias is not a twentieth canonical page").not.toContain(new URL("/hi/daily-horoscope", origin).href);
  for (const path of heldDrafts) {
    expect(locations, `${path} remains excluded from the public sitemap`).not.toContain(new URL(path, origin).href);
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), `${path} is not a public admitted translation`).toBe(404);
    expect(response.headers()["x-robots-tag"], `${path} remains noindex`).toMatch(/\bnoindex\b/i);
  }
});

for (const row of monitoredRoutes) {
  test(`${row.cluster ? "approved" : "standalone"} locale ${row.locale} ${row.path}: crawl, ${row.cluster ? "reciprocal" : "standalone"} metadata and 390px navigation`, async ({ page, context, baseURL }, testInfo) => {
    test.setTimeout(60_000);
    const origin = canonicalSeoOrigin(process.env.NEXT_PUBLIC_APP_URL ?? baseURL!);
    const canonical = new URL(row.path, origin).href;
    const expectedAlternates = row.cluster ? [
      { language: "en", href: new URL(row.cluster.en, origin).href },
      { language: "hi", href: new URL(row.cluster.hi, origin).href },
      { language: "x-default", href: new URL(row.cluster.en, origin).href }
    ] : [];
    await page.setViewportSize({ width: 390, height: 844 });
    // An English saved preference must not relabel a dedicated Hindi URL.
    await context.addCookies([{ name: "naksharix-language", value: "en", url: baseURL! }]);
    await page.addInitScript(() => localStorage.setItem("naksharix-theme", "light"));
    const response = await page.goto(row.path, { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(200);
    expect(response?.request().redirectedFrom(), "An approved URL must resolve directly").toBeNull();
    expect(new URL(page.url()).pathname).toBe(row.path);
    expect(response?.headers()["x-robots-tag"] ?? "").not.toMatch(/\b(?:noindex|none)\b/i);

    // Parse the actual response bytes, independently of hydrated DOM changes.
    const server = await page.evaluate(html => {
      const document = new DOMParser().parseFromString(html, "text/html");
      return {
        language: document.documentElement.lang,
        // Absolute origin URLs with an empty path and with '/' identify the
        // same resource. Parse both sides without relaxing path/query/host.
        canonical: [...document.querySelectorAll<HTMLLinkElement>('link[rel="canonical"]')].map(link => new URL(link.getAttribute("href") ?? "").href),
        alternates: [...document.querySelectorAll<HTMLLinkElement>('link[rel="alternate"][hreflang]')]
          .map(link => ({ language: link.hreflang, href: new URL(link.getAttribute("href") ?? "").href }))
          .sort((a, b) => a.language.localeCompare(b.language)),
        robots: [...document.querySelectorAll<HTMLMetaElement>('meta[name="robots"],meta[name="googlebot"]')].map(meta => meta.content),
        title: document.title.trim(),
        description: document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content.trim()
      };
    }, await response!.text());
    expect(server.language).toBe(row.locale);
    expect(server.canonical).toEqual([canonical]);
    expect(server.alternates).toEqual(expectedAlternates);
    expect(server.robots.join(",")).not.toMatch(/\b(?:noindex|none)\b/i);
    expect(server.title.length).toBeGreaterThan(0);
    expect(server.description?.length ?? 0).toBeGreaterThan(0);
    await expect(page.locator("html")).toHaveAttribute("lang", row.locale);
    expect(await page.locator("html").evaluate(element => getComputedStyle(element).direction)).toBe("ltr");
    const heading = page.getByRole("main").getByRole("heading", { level: 1 });
    await expect(heading).toHaveCount(1);
    await expect(heading).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('[data-menu-ready="true"]').first()).toBeAttached();
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const layout = await page.evaluate(() => ({
      viewport: innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
      heading: (() => { const box = document.querySelector("main h1")!.getBoundingClientRect(); return { left: box.left, right: box.right }; })()
    }));
    expect(layout.viewport).toBe(390);
    expect(Math.max(layout.document, layout.body), "No horizontal document overflow at mobile width").toBeLessThanOrEqual(392);
    expect(layout.heading.left).toBeGreaterThanOrEqual(-1);
    expect(layout.heading.right).toBeLessThanOrEqual(391);

    const trigger = page.getByRole("button", { name: "Open navigation menu", exact: true });
    await trigger.click();
    const menu = page.getByRole("dialog", { name: "Navigation menu", exact: true });
    await expect(menu).toBeVisible();
    const menuLinks = menu.locator("aside > div:last-child > a[href]");
    const coreDestinations = row.locale === "hi"
      ? ["/hi", "/hi/free-kundli", "/hi/aaj-ka-rashifal", "/hi/about"]
      : ["/", "/kundli", "/daily-horoscope", "/about"];
    for (const href of coreDestinations) {
      expect(await menuLinks.and(menu.locator(`a[href="${href}"]`)).count(), `Available mobile destination: ${href}`).toBeGreaterThan(0);
    }
    const navigation = await menuLinks.evaluateAll(links => {
      const rgb = (value: string) => {
        const channels = value.match(/[\d.]+/g)?.map(Number);
        if (!channels || channels.length < 3 || (channels[3] ?? 1) !== 1) throw new Error(`Require opaque computed navigation colour: ${value}`);
        return channels;
      };
      const luminance = (value: number[]) => value.slice(0, 3).map(channel => channel / 255)
        .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
        .reduce((total, channel, index) => total + channel * [0.2126, 0.7152, 0.0722][index], 0);
      return links.map(element => {
        const link = element as HTMLAnchorElement;
        const style = getComputedStyle(link), box = link.getBoundingClientRect();
        // Each actual navigation link has its own opaque background. Fail
        // rather than invent a contrast result if that rendering changes.
        if (style.backgroundImage !== "none" || Number(style.opacity) !== 1) throw new Error("Navigation requires a new gradient/alpha-aware measurement");
        const foreground = luminance(rgb(style.color)), background = luminance(rgb(style.backgroundColor));
        return {
          href: link.getAttribute("href"), text: link.textContent?.trim() ?? "",
          left: box.left, right: box.right, width: box.width, height: box.height,
          clientWidth: link.clientWidth, scrollWidth: link.scrollWidth,
          foreground: style.color, background: style.backgroundColor,
          fontSize: Number.parseFloat(style.fontSize), visibility: style.visibility,
          contrastRatio: (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05)
        };
      });
    });
    expect(navigation.length).toBeGreaterThanOrEqual(coreDestinations.length);
    for (const sample of navigation) {
      expect(sample.text.length, sample.href ?? "navigation label").toBeGreaterThan(0);
      expect(sample.visibility).toBe("visible");
      expect(sample.width).toBeGreaterThan(0);
      expect(sample.height).toBeGreaterThan(0);
      expect(sample.left).toBeGreaterThanOrEqual(0);
      expect(sample.right).toBeLessThanOrEqual(391);
      expect(sample.scrollWidth, `${sample.href}: label is not horizontally clipped`).toBeLessThanOrEqual(sample.clientWidth + 1);
      expect(sample.contrastRatio, `${sample.href}: rendered menu text contrast`).toBeGreaterThanOrEqual(4.5);
    }
    // Exercise the scrollable drawer, then its actual close interaction.
    await menuLinks.last().scrollIntoViewIfNeeded();
    await expect(menuLinks.last()).toBeInViewport();
    await menu.getByRole("button", { name: "Close navigation menu", exact: true }).click();
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    await testInfo.attach("approved-route-mobile-evidence.json", {
      body: JSON.stringify({ route: row.path, locale: row.locale, cluster: row.cluster, standaloneSource: row.cluster ? undefined : standaloneSource,
        canonicalOrigin: origin, server, layout, navigation,
        scope: "Candidate runtime: 18 approved reciprocal URLs plus one admitted standalone Hindi guide, metadata and 390px navigation; not Google indexing, production deployment or whole-site accessibility." }, null, 2),
      contentType: "application/json"
    });
  });
}
