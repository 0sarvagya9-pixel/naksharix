import { tithis } from "../astrology/own-engine/panchang-lunar";
import { tarotDisplayLocale, tarotReferenceCards } from "../astrology/tarot-reading";
import type { Locale } from "../i18n";
import { normalizeSearchTerm } from "./public-search";
import { redirectSourceAliases } from "./redirect-source-aliases";
import { tarotCardAnswers } from "./tarot-card-answers";

const contextWords = new Set(["tarot", "card", "cards", "meaning", "of", "the", "upright", "reversed"]);

/** These separately attested aliases remain preview-only. A redirect does not
 * authorize translated prose, bare Tarot intent, festival dates, or a native
 * language release. The displayed answer uses the actual destination content. */
export function redirectSourceAnswers(
  query: string,
  requestedLocale: string,
  preview: boolean,
  baseLocale?: Locale,
  previewLocale?: string,
) {
  if (!preview || !Object.hasOwn(redirectSourceAliases, requestedLocale)) return [];
  const term = normalizeSearchTerm(query);
  const phrase = ` ${term} `;
  const rows = redirectSourceAliases[requestedLocale] ?? [];

  for (const row of rows) {
    const title = normalizeSearchTerm(row.sourceTitle);
    if (row.family === "tarot-card") {
      if (!term.split(" ").includes("tarot") || !phrase.includes(` ${title} `)) continue;
      const context = phrase.replace(` ${title} `, " ").trim().split(/\s+/u);
      if (!context.every(word => contextWords.has(word))) continue;
      const readerBase = baseLocale ?? (requestedLocale === "hi" || requestedLocale === "hinglish" ? requestedLocale : "en");
      const readerPreview = baseLocale === undefined ? (requestedLocale === "es" ? "es" : undefined) : previewLocale;
      const display = tarotDisplayLocale(readerBase, readerPreview);
      const card = tarotReferenceCards(display).find(item => item.id === `tarot-card-${row.target}`);
      if (!card) continue;
      const orientation = ["upright", "reversed"].filter(word => context.includes(word)).join(" ");
      const [answer] = tarotCardAnswers(`tarot ${card.name} ${orientation}`, readerBase, readerPreview);
      if (!answer) return [];
      return [{ ...answer, sourceTitle: row.sourceTitle, sourceLocale: requestedLocale }];
    }

    const tithiQueries = row.requiresTithiContext
      ? [`tithi ${title}`, `${title} tithi`, `तिथि ${title}`, `${title} तिथि`]
      : [title];
    if (!tithiQueries.includes(term)) continue;
    const sameTitle = rows.filter(item => item.family === "tithi" && normalizeSearchTerm(item.sourceTitle) === title);
    if (new Set(sameTitle.map(item => `${item.target}:${item.paksha ?? "both"}`)).size !== 1) return [];
    const positions = tithis.flatMap((name, index) =>
      name.toLowerCase() === row.target && (row.paksha !== "shukla" || index < 15) ? [index] : []);
    if (!positions.length) return [];
    const name = tithis[positions[0]];
    const ranges = positions.map(index => `${index < 15 ? "Shukla Paksha (waxing)" : "Krishna Paksha (waning)"}: ${index * 12}°–${(index + 1) * 12}°`).join("; ");
    const qualifier = row.paksha === "shukla" ? "Shukla " : "";
    const phaseNote = row.target === "purnima" || row.target === "amavasya"
      ? " This lunar-day interval is distinct from the instant of the astronomical Moon phase." : "";
    return [{
      path: "/panchang", href: `/panchang#panchang-tithi-${row.target}`, locale: "en",
      heading: `${qualifier}${name} — Tithi reference`,
      sourceTitle: row.sourceTitle, sourceLocale: requestedLocale,
      answer: `${qualifier}${name} is a lunar day measured by the Moon's longitude ahead of the Sun. ${ranges}. Each interval includes its start and ends when the next Tithi begins.${phaseNote} Use the Panchang for your date and location to check the local Tithi.`,
    }];
  }
  return [];
}
