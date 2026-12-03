import "server-only";
import { prisma } from "@/lib/db";
import { normalizeSearchTerm, type PublicSearchEntry, type SearchLocale } from "./public-search";

type PlacedDocument = { path: string; title: string | null; summary: string | null; textLanguage: "en" | "hi" | "hi-Latn" | null };

export async function verifiedSearchDocuments(query: string, locale: SearchLocale): Promise<PlacedDocument[]> {
  const term = normalizeSearchTerm(query);
  if (!term) return [];
  try {
    return await prisma.$queryRaw<PlacedDocument[]>`
      WITH matches AS (
        SELECT p."path", p."locale", d."title", d."summary", d."locale" AS "textLanguage"
        FROM "PublicSearchPlacement" p JOIN "PublicSearchSource" s ON s."path" = p."path"
        LEFT JOIN "PublicSearchDocument" d ON d."path" = p."path" AND d."runId" = s."runId"
          AND d."locale" = CASE p."locale" WHEN 'hinglish' THEN 'hi-Latn' ELSE p."locale" END
        WHERE p."locale" IN ('en', 'hi', 'hinglish') AND p."term" = ${term}
      )
      SELECT "path", "title", "summary", "textLanguage" FROM matches
      WHERE "locale" = ${locale}
         OR ("textLanguage" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM matches WHERE "locale" = ${locale}))
      ORDER BY "path"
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
    return { href: row.path, category, textLanguage: row.textLanguage ?? undefined, title: { en: title, hi: title, hinglish: title },
      description: { en: summary, hi: summary, hinglish: summary } };
  })];
}
