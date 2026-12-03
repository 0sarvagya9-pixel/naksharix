import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";
import { languagePreviewEnabled } from "@/lib/localization/preview-availability";
import { indexedPassages } from "./answer-passages";
import { answerAnchor } from "./answer-anchor";
import { normalizeSearchTerm } from "./public-search";
import { previewAnswerRevision } from "./preview-answer-revision";
import { previewTopicRevision } from "./preview-topic-revision";
import { previewNakshatraRevision } from "./preview-nakshatra-revision";
import { nakshatraDirectory } from "@/lib/nakshatra/directory";
import { manualReports } from "@/lib/manual-catalogue";
import { zodiacSigns } from "@/lib/zodiac";

const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const current = new Map(indexedPassages.map(row => [
  digest([row.path, row.heading, digest(row.answer)].join("\0")), row,
]));
const catalogue = new Map([
  ...manualReports.map(report => [`/reports/${report.slug}`, report.name.en]),
  ...zodiacSigns.map(sign => [`/horoscope/${sign.slug}`, sign.name]),
  ...nakshatraDirectory.map(guide => [`/nakshatra/${guide.slug}`, guide.name]),
].map(([path, name]) => [digest([path, name].join("\0")), path]));

export async function translatedSearchPreview(query: string, locale: string) {
  const empty = { answers: [], cataloguePath: undefined };
  if (!query || !languagePreviewEnabled()) return empty;
  try {
    const rows = await prisma.$queryRaw<{ revision: string; target: string }[]>`
      SELECT "revision", "target" FROM "PreviewAnswerAlias"
      WHERE "revision" IN (${previewAnswerRevision}, ${previewTopicRevision}, ${previewNakshatraRevision}) AND "locale" = ${locale}
      AND "key" = ${digest(normalizeSearchTerm(query))}
    `;
    if (rows.length !== 1) return empty;
    const match = rows[0];
    if (match.revision !== previewAnswerRevision) return { answers: [], cataloguePath: catalogue.get(match.target) };
    const row = current.get(match.target);
    return row ? { answers: [{ ...row, href: row.path + "#" + answerAnchor(row.heading) }], cataloguePath: undefined } : empty;
  } catch {
    // An older installation still serves its public answers and ordinary search.
    return empty;
  }
}
