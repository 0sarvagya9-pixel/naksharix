import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";
import { languagePreviewEnabled } from "@/lib/localization/preview-availability";
import { indexedPassages } from "./answer-passages";
import { answerAnchor } from "./answer-anchor";
import { normalizeSearchTerm } from "./public-search";
import { previewAnswerRevision } from "./preview-answer-revision";

const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const current = new Map(indexedPassages.map(row => [
  digest([row.path, row.heading, digest(row.answer)].join("\0")), row,
]));

export async function translatedAnswerPreview(query: string, locale: string) {
  if (!query || locale === "en" || !languagePreviewEnabled()) return [];
  try {
    const rows = await prisma.$queryRaw<{ target: string }[]>`
      SELECT "target" FROM "PreviewAnswerAlias"
      WHERE "revision" = ${previewAnswerRevision} AND "locale" = ${locale}
      AND "key" = ${digest(normalizeSearchTerm(query))}
    `;
    const row = rows.length === 1 && current.get(rows[0].target);
    return row ? [{ ...row, href: row.path + "#" + answerAnchor(row.heading) }] : [];
  } catch {
    // An older installation still serves its public answers and ordinary search.
    return [];
  }
}
