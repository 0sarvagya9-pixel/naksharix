import type { Locale } from "@/lib/i18n";
import cards from "./tarot-card-reflections.json";
import { publicTarotSpreads } from "./tarot-spreads";

export type TarotDisplayLocale = Locale | "es";
type CardName = keyof typeof cards;
type Spread = (typeof publicTarotSpreads)[number];
export type TarotCard = { name: CardName; position: string; reversed: boolean };
export type TarotReading = { cards: TarotCard[]; interpretation?: string; interpretationSource?: "editorial" | "model"; locale: Locale };

export function tarotDisplayLocale(locale: Locale, preview?: string): TarotDisplayLocale {
  return preview === "es" ? "es" : locale;
}
export function tarotLang(locale: TarotDisplayLocale) {
  return locale === "hinglish" ? "hi-Latn" : locale;
}
export function tarotCardAnchor(name: string) {
  return "tarot-card-" + name.toLowerCase().replaceAll(" ", "-");
}

export function tarotReferenceCards(locale: TarotDisplayLocale) {
  return Object.entries(cards).map(([name, translations]) => ({
    id: tarotCardAnchor(name),
    ...translations[locale]
  }));
}
export function cardReflection(card: TarotCard, locale: TarotDisplayLocale) {
  const entry = cards[card.name][locale];
  return { name: entry.name, text: card.reversed ? entry.reversed : entry.upright };
}

// The public reader displays three distinct cards in their server-assigned positions.
export function parseTarotReading(value: unknown, spread: Spread, locale: Locale): TarotReading | undefined {
  if (!value || typeof value !== "object") return;
  const data = value as Record<string, unknown>;
  if (data.spread !== spread.id || !Array.isArray(data.cards) || data.cards.length !== spread.positions.length) return;
  const seen = new Set<string>();
  const result: TarotCard[] = [];
  for (const [index, card] of data.cards.entries()) {
    if (!card || typeof card.name !== "string" || !Object.hasOwn(cards, card.name) || seen.has(card.name) ||
        card.position !== spread.positions[index] || typeof card.reversed !== "boolean") return;
    seen.add(card.name);
    result.push({ name: card.name as CardName, position: card.position, reversed: card.reversed });
  }
  const raw = typeof data.interpretation === "string" ? data.interpretation.trim() : "";
  const interpretation = raw && !/^(?:undefined|null|\[object Object\])$|^[{\[]/.test(raw) ? raw : undefined;
  const interpretationSource = data.interpretationSource === "model" || data.interpretationSource === "editorial" ? data.interpretationSource : undefined;
  const replyLocale = data.locale === "hi" || data.locale === "hinglish" || data.locale === "en" ? data.locale : locale;
  return { cards: result, interpretation, interpretationSource, locale: replyLocale };
}

export const tarotNotes = {
  en: {
    overview:"Explore your question with three cards from the Major Arcana.",
    intro:"Choose a spread and a question. Reveal the cards to read a reflection for each position.",
    title:"Reading your spread", empty:"Your card reflections will appear after you reveal the spread.",
    reflection:"Reflection", extra:"Additional interpretation",
    required:"Enter a question before you shuffle.", limited:"Your reading limit has been reached. Wait before trying again. Your question is still here.",
    failed:"We could not confirm the draw. Your question and spread have been kept. Select Reveal to try again.",
    prompts:{"three-card":"Compare the three positions. Which influence from the past can help you decide what to do next?",love:"Which feeling or concern would you like to discuss with the other person?",career:"Choose one small action you can take about the work challenge you identified."}
  },
  hi: {
    overview:"मेजर आर्काना के तीन कार्डों से अपने सवाल पर विचार करें।",
    intro:"एक स्प्रेड चुनें और सवाल लिखें। कार्ड खोलकर हर स्थान पर दिया गया चिंतन प्रश्न पढ़ें।",
    title:"अपने स्प्रेड को समझें",empty:"कार्ड खोलने पर हर स्थान से जुड़ा चिंतन प्रश्न यहाँ मिलेगा।",
    reflection:"चिंतन प्रश्न",extra:"अतिरिक्त व्याख्या",
    required:"कार्ड फेंटने से पहले अपना सवाल लिखें।",limited:"रीडिंग की सीमा पूरी हो गई है। फिर कोशिश करने से पहले कुछ समय रुकें। आपका सवाल यहीं है।",
    failed:"कार्ड निकलने की पुष्टि नहीं हो सकी। आपका सवाल और स्प्रेड यहीं हैं। फिर से कोशिश करने के लिए कार्ड खोलें।",
    prompts:{"three-card":"तीनों स्थानों को साथ देखें। अतीत का कौन-सा अनुभव अगला कदम चुनने में मदद कर सकता है?",love:"किस भावना या चिंता पर आप दूसरे व्यक्ति से बात करना चाहेंगे?",career:"काम से जुड़ी जो चुनौती आपने पहचानी है, उसके लिए एक छोटा कदम चुनें।"}
  },
  hinglish: {
    overview:"Major Arcana ke teen cards se apne sawaal par gaur karein.",
    intro:"Ek spread chunein aur apna sawaal likhein. Cards reveal karke har position ka reflection padhein.",
    title:"Apna spread samjhein",empty:"Cards reveal karne par har position ka reflection dikhega.",
    reflection:"Sochne ka sawaal",extra:"Aur interpretation",
    required:"Shuffle karne se pehle apna sawaal likhein.",limited:"Reading ki limit poori ho gayi hai. Phir koshish karne se pehle thoda rukein. Aapka sawaal yahin hai.",
    failed:"Cards ki draw confirm nahi hui. Aapka sawaal aur spread yahin hain. Phir koshish karne ke liye Reveal chunein.",
    prompts:{"three-card":"Teenon positions ko saath dekhein. Pichhla kaunsa tajurba aapka agla kadam chunne mein madad karega?",love:"Kis feeling ya chinta par aap doosre vyakti se baat karna chahenge?",career:"Kaam ki jo challenge aapne pehchaani hai, us par ek chhota action chunein."}
  },
  es: {
    overview:"Explora tu pregunta con tres cartas de los arcanos mayores.",
    intro:"Elige una tirada y escribe tu pregunta. Revela las cartas para leer una reflexión sobre cada posición.",
    title:"Cómo leer tu tirada",empty:"Las reflexiones de cada carta aparecerán cuando reveles la tirada.",
    reflection:"Para reflexionar",extra:"Interpretación adicional",
    required:"Escribe una pregunta antes de barajar.",limited:"Has alcanzado el límite de lecturas. Espera antes de volver a intentarlo. Tu pregunta sigue aquí.",
    failed:"No se pudo confirmar la tirada. Tu pregunta y la tirada siguen aquí. Selecciona «Revelar» para intentarlo de nuevo.",
    prompts:{"three-card":"Compara las tres posiciones. ¿Qué experiencia del pasado te ayuda a decidir tu próximo paso?",love:"¿Qué sentimiento o inquietud te gustaría conversar con la otra persona?",career:"Elige un pequeño paso que puedas dar para afrontar el reto laboral que has identificado."}
  }
} as const;

export const tarotSpanishLabels = {
  navTarot:"Tarot", tarotPageTitle:"Lectura de tarot", tarotPageSubtitle:"Elige una tirada de tres cartas para reflexionar sobre tu pregunta.",
  interactiveTarot:"Tarot interactivo",shuffleCosmicDeck:"Baraja las cartas",pastPresentFuture:"Pasado, presente y futuro",
  loveClarity:"Claridad en el amor",careerPath:"Camino profesional",past:"Pasado",present:"Presente",future:"Futuro",
  heart:"Corazón",block:"Obstáculo",guidance:"Orientación",current:"Situación actual",challenge:"Reto",nextStep:"Próximo paso",
  tarotQuestionPlaceholder:"Escribe tu pregunta",shuffle:"Barajar",drawCards:"Sacar cartas",reveal:"Revelar",
  revealing:"Revelando…",mysticCard:"Carta",upright:"Al derecho",reversed:"Invertida"
} as const;
