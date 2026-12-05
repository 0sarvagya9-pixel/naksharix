import { tarotDisplayLocale, tarotReferenceCards } from "../astrology/tarot-reading";
import type { Locale } from "../i18n";
import { normalizeSearchTerm } from "./public-search";
import { tarotCardAnswers } from "./tarot-card-answers";
import { tarotSourceTitles } from "./tarot-source-titles";

const contextWords = new Set(["tarot", "card", "cards", "meaning", "of", "the", "upright", "reversed"]);

/** Source titles identify the card; its answer uses the destination's reader language.
 * Keep the explicit Tarot context: a source-backed name such as La Mort or O Papa
 * does not identify a card when the user asks about that name alone. */
export function tarotSourceAnswers(
  query: string,
  requestedLocale: string,
  preview: boolean,
  baseLocale?: Locale,
  previewLocale?: string,
) {
  if (!preview || !Object.hasOwn(tarotSourceTitles, requestedLocale)) return [];
  const term = normalizeSearchTerm(query);
  if (!term.split(" ").includes("tarot")) return [];
  const phrase = ` ${term} `;
  for (const [label, slug] of tarotSourceTitles[requestedLocale] ?? []) {
    const title = normalizeSearchTerm(label);
    if (!phrase.includes(` ${title} `)) continue;
    const context = phrase.replace(` ${title} `, " ").trim().split(/\s+/u);
    if (!context.every(word => contextWords.has(word))) continue;
    const readerBase = baseLocale ?? (requestedLocale === "hi" || requestedLocale === "hinglish" ? requestedLocale : "en");
    const readerPreview = baseLocale === undefined ? (requestedLocale === "es" ? "es" : undefined) : previewLocale;
    const display = tarotDisplayLocale(readerBase, readerPreview);
    const card = tarotReferenceCards(display).find(item => item.id === `tarot-card-${slug}`);
    if (!card) continue;
    const orientation = ["upright", "reversed"].filter(word => context.includes(word)).join(" ");
    const [answer] = tarotCardAnswers(`tarot ${card.name} ${orientation}`, readerBase, readerPreview);
    if (!answer) return [];
    return [{ ...answer, sourceTitle: label, sourceLocale: requestedLocale }];
  }
  return [];
}
