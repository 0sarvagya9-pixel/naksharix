import { tarotDisplayLocale, tarotLang, tarotReferenceCards, tarotSpanishLabels } from "../astrology/tarot-reading";
import { t, type Locale } from "../i18n";
import { normalizeSearchTerm } from "./public-search";

const tarotWords = new Set(["tarot", "टैरो", "टैरोट"]);
const contextWords = new Set((
  "card cards reading meaning of the and is what does mean in upright reversed " +
  "कार्ड का के की अर्थ मतलब क्या है होता हैं में सीधा सीधे उल्टा उलटा उल्टे उलटे " +
  "ka ke ki matlab arth kya hai hota me mein seedha sidha ulta " +
  "carta cartas de del en el la los las al qué significa significado posición derecho derecha invertida invertido revés"
).split(" "));
const uprightWords = new Set(["upright", "सीधा", "सीधे", "seedha", "sidha", "derecho", "derecha"]);
const reversedWords = new Set(["reversed", "उल्टा", "उलटा", "उल्टे", "उलटे", "ulta", "invertida", "invertido", "revés"]);

/** Search uses the same effective reader language and deck as /tarot. Card names alone
 * are ambiguous with other site tools. Never infer this intent from the card name. */
export function tarotCardAnswers(query: string, baseLocale: Locale, previewLocale?: string) {
  const term = normalizeSearchTerm(query);
  if (!term.split(" ").some(word => tarotWords.has(word))) return [];

  const locale = tarotDisplayLocale(baseLocale, previewLocale);
  const phrase = ` ${term} `;
  for (const card of tarotReferenceCards(locale)) {
    const full = normalizeSearchTerm(card.name);
    const short = locale === "en" ? full.replace(/^the /u, "")
      : locale === "es" ? full.replace(/^(?:el|la|los|las) /u, "") : full;
    const matched = [full, short].find(name => phrase.includes(` ${name} `));
    if (!matched) continue;

    // Read modifiers outside the matched title. The Hindi/Hinglish Hanged Man title
    // itself includes the word for reversed, even when the card is upright.
    const context = phrase.replace(` ${matched} `, " ").trim().split(/\s+/u);
    if (!context.every(word => tarotWords.has(word) || contextWords.has(word))) continue;
    const upright = context.some(word => uprightWords.has(word));
    const reversed = context.some(word => reversedWords.has(word));
    const label = (key: "upright" | "reversed") => locale === "es" ? tarotSpanishLabels[key] : t(locale, key);
    const answer = upright !== reversed
      ? (upright ? card.upright : card.reversed)
      : `${label("upright")} — ${card.upright} ${label("reversed")} — ${card.reversed}`;
    return [{ path: "/tarot", href: `/tarot#${card.id}`, locale: tarotLang(locale), heading: card.name, answer }];
  }
  return [];
}
