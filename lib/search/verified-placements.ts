import "server-only";
import { publishedDestinationForLocale } from "@/lib/seo-localization";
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

function documentEntry(row: PlacedDocument, category?: PublicSearchEntry["category"]): PublicSearchEntry {
  const title = row.title!, summary = row.summary!;
  return {
    href: row.path,
    category: category ?? (row.path.startsWith("/reports/") ? "report" : row.path.includes("calculator") ? "tool" : "article"),
    textLanguage: row.textLanguage ?? undefined,
    title: { en: title, hi: title, hinglish: title },
    description: { en: summary, hi: summary, hinglish: summary },
  };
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
  return [...catalogue, ...extra.filter(row => current.has(row.path)).map(row => documentEntry(row))];
}

// Only the empty-result path uses document retrieval. Read observed, matching
// source revisions and check this release's public paths before exposing any hit.
export async function searchPublishedDocuments(
  query: string, locale: SearchLocale, catalogue: readonly PublicSearchEntry[],
  getPublicPaths: () => Promise<ReadonlySet<string>>,
): Promise<PublicSearchEntry[]> {
  const normalized = normalizeSearchTerm(query);
  const qualifier = normalized.match(/\b(?:only )?in (hindi|english)$/u);
  const requestedLanguage = qualifier?.[1] === "hindi" ? "hi" : qualifier ? "en" : null;
  let content = normalized.slice(0, qualifier?.index ?? normalized.length).replace(/\bkundali\b/gu, "kundli").trim();
  // English stemming drops negations and restrictive modifiers. Never drop an
  // explicit requirement that the page text might contradict.
  if (/\b(?:without|only|no|not|except|hindi|english)\b/u.test(content)) return [];
  if (!content || content.split(/\s+/u).length > 12) return [];
  if (requestedLanguage) {
    const terms = content.split(/\s+/u);
    const action = /^(?:open|show|see|view|make|making|create|generate|calculate|check)$/u;
    const name = terms.filter(term => !action.test(term) && term !== "free" && term !== "online").join(" ");
    // Ignore generic action words only when the complete subject names a real
    // calculator, and keep price/access qualifiers in the document lookup.
    if (name && catalogue.some(entry => entry.calculator?.names.includes(name)
      && (!terms.includes("free") || entry.calculator.free))) {
      content = terms.filter(term => !action.test(term)).join(" ");
    }
  }

  try {
    const paths = await getPublicPaths();
    const publicPaths = [...paths].filter(path => !path.startsWith("/shop/")).map(path => ({
      path, alternate: requestedLanguage ? publishedDestinationForLocale(path, requestedLanguage) ?? null : null,
    }));
    if (!publicPaths.length) return [];
    const matches = await prisma.$queryRaw<PlacedDocument[]>`
      WITH lookup AS (
        SELECT plainto_tsquery('english', ${content}) AS words, to_tsvector('english', ${content}) AS vector
      ), published AS (
        SELECT d."path", d."locale", d."title", d."summary", route.alternate
        FROM "PublicSearchDocument" d
        JOIN "PublicSearchSource" s ON s."path" = d."path" AND s."runId" = d."runId"
        JOIN jsonb_to_recordset(${JSON.stringify(publicPaths)}::jsonb) AS route(path text, alternate text)
          ON route.path = d."path"
        WHERE d."locale" IN ('en', 'hi', 'hi-Latn')
      ), ranked AS (
        SELECT d.*, words.title @@ q.words AS title_match,
               CASE WHEN numnode(words.slug) >= 3 AND q.vector @@ words.slug
                         THEN numnode(words.slug) ELSE 0 END AS named_route,
               ts_rank_cd(words.vector, q.words) AS score
        FROM published d CROSS JOIN lookup q CROSS JOIN LATERAL (
          SELECT setweight(to_tsvector('english', d."title"), 'A') ||
                 setweight(to_tsvector('english', d."summary"), 'B') AS vector,
                 to_tsvector('english', d."title") AS title, to_tsvector('english', d."summary") AS summary,
                 to_tsvector('english', replace(substring(d."path" FROM '[^/]+$'), '-', ' ')) AS path_words,
                 plainto_tsquery('english', replace(substring(d."path" FROM '[^/]+$'), '-', ' ')) AS slug
        ) words
        WHERE numnode(q.words) >= CASE WHEN ${requestedLanguage}::text IS NULL THEN 3 ELSE 1 END
          AND words.vector @@ q.words
          AND tsvector_to_array(words.title) && tsvector_to_array(q.vector)
          AND (words.title @@ q.words OR (words.summary @@ q.words
            AND tsvector_to_array(words.path_words) && tsvector_to_array(q.vector)))
      ), destinations AS (
        SELECT target."path", target."title", target."summary", target."locale" AS "textLanguage",
               bool_or(r.title_match) AS title_match, MAX(r.named_route) AS named_route, MAX(r.score) AS score
        FROM ranked r JOIN published target ON target."path" = CASE
          WHEN ${requestedLanguage}::text IS NULL OR r."locale" = ${requestedLanguage}::text THEN r."path"
          ELSE r.alternate END
        WHERE ${requestedLanguage}::text IS NULL OR target."locale" = ${requestedLanguage}::text
        GROUP BY target."path", target."title", target."summary", target."locale"
      )
      SELECT "path", "title", "summary", "textLanguage" FROM destinations
      ORDER BY title_match DESC, named_route DESC, ("path" NOT IN ('/', '/hi')) DESC, score DESC, ("textLanguage" = ${locale === "hinglish" ? "hi-Latn" : locale}) DESC, "path"
      LIMIT 8
    `;
    return matches.map(row => documentEntry(row, catalogue.find(entry => entry.href === row.path)?.category));
  } catch {
    return [];
  }
}
