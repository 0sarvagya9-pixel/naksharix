import "server-only";
import { prisma } from "@/lib/db";
import { normalizeSearchTerm, type PublicSearchEntry, type SearchLocale } from "./public-search";

type PlacedDocument = { path: string; title: string | null; summary: string | null };

export async function verifiedSearchDocuments(query: string, locale: SearchLocale): Promise<PlacedDocument[]> {
  const term = normalizeSearchTerm(query);
  if (!term) return [];
  try {
    return await prisma.$queryRaw<PlacedDocument[]>`
      SELECT p."path", d."title", d."summary"
      FROM "PublicSearchPlacement" p JOIN "PublicSearchSource" s ON s."path" = p."path"
      LEFT JOIN "PublicSearchDocument" d ON d."path" = p."path" AND d."runId" = s."runId"
        AND d."locale" = ${locale === "hinglish" ? "hi-Latn" : locale}
      WHERE p."locale" = ${locale} AND p."term" = ${term} ORDER BY p."path"
    `;
  } catch {
    // Older databases and temporary outages retain the existing public catalogue.
    return [];
  }
}

export async function publishedSearchEntries(
  catalogue: PublicSearchEntry[], placements: PlacedDocument[], getPublicPaths: () => Promise<ReadonlySet<string>>,
): Promise<PublicSearchEntry[]> {
  const known = new Set(catalogue.map(entry => entry.href));
  const extra = placements.filter(row => !known.has(row.path) && row.title && row.summary && !row.path.startsWith("/shop/"));
  if (!extra.length) return catalogue;
  // Live products come only from the active shop catalogue. Other entries must
  // also be public in this release, including any conditional Puja or AI pages.
  let current: ReadonlySet<string>;
  try { current = await getPublicPaths(); } catch { return catalogue; }
  return [...catalogue, ...extra.filter(row => current.has(row.path)).map(row => {
    const title = row.title!, summary = row.summary!;
    const category: PublicSearchEntry["category"] = row.path.startsWith("/reports/") ? "report"
      : row.path.includes("calculator") ? "tool" : "article";
    return { href: row.path, category, title: { en: title, hi: title, hinglish: title },
      description: { en: summary, hi: summary, hinglish: summary } };
  })];
}
