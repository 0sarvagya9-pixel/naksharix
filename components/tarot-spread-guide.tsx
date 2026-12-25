"use client";

import Link from "next/link";
import { RevealDetailsFragment } from "@/components/reveal-details-fragment";
import { EditorialServiceBanner } from "@/components/home/editorial-service-banner";
import { useLanguage } from "@/components/language-provider";
import { tarotDisplayLocale, tarotLang, tarotReferenceCards, tarotSpanishLabels } from "@/lib/astrology/tarot-reading";

const guides = {
  en: {
    eyebrow:"Tarot exploration",headline:"A symbolic path to reflection",caption:"Explore traditional card symbolism and thoughtful questions. This is not a verified prediction or professional advice.",image:"Decorative tarot card illustration",library:"Explore the learning library",
    title:"How to read a three-card tarot spread",steps:"Choose a spread, enter one question, and use Shuffle, Draw Cards, then Reveal. Read each card alongside its position.",
    positions:[
      ["Past / Present / Future","Consider what shaped the situation, what is happening now, and which possibility you can prepare for."],
      ["Love Clarity","Heart, Block, and Guidance can help you name a feeling, identify a concern, and think of a conversation to have."],
      ["Career Path","Current, Challenge, and Next Step can help you describe a work decision and choose an action you can take."]
    ],deck:"Which tarot cards can I draw?",description:"Choose a Major Arcana card to read its reflection questions for both orientations.",list:"Cards in this reader",link:"Tarot questions for reflection"
  },
  hi: {
    eyebrow:"टैरो",headline:"प्रतीकों से अपने सवाल पर विचार करें",caption:"कार्ड के संकेतों को समझें और उनसे जुड़े सवालों पर सोचें। इसे प्रमाणित भविष्यवाणी या पेशेवर सलाह न मानें।",image:"टैरो कार्ड का सजावटी चित्र",library:"अध्ययन सामग्री देखें",
    title:"तीन कार्डों का स्प्रेड कैसे पढ़ें",steps:"एक स्प्रेड चुनें और सवाल लिखें। पहले कार्ड फेंटें, फिर तीन कार्ड निकालें और उन्हें खोलें। हर कार्ड को उसके स्थान के साथ पढ़ें।",
    positions:[
      ["अतीत / वर्तमान / भविष्य","सोचें कि स्थिति यहाँ तक कैसे पहुँची, अभी क्या हो रहा है और आगे आप किस संभावना के लिए तैयारी कर सकते हैं।"],
      ["प्रेम में स्पष्टता","अपनी भावना, राह की अड़चन और आगे की बातचीत पर एक-एक करके विचार करें।"],
      ["करियर की दिशा","काम की मौजूदा स्थिति और चुनौती पहचानें, फिर ऐसा अगला कदम चुनें जिसे आप उठा सकें।"]
    ],deck:"कौन-से टैरो कार्ड निकल सकते हैं?",description:"मेजर आर्काना का कोई कार्ड चुनें। कार्ड सीधा या उल्टा आए तो उस पर विचार करने के लिए अलग सवाल मिलेगा।",list:"इस रीडर के कार्ड",link:"टैरो के ज़रिए चिंतन के सवाल"
  },
  hinglish: {
    eyebrow:"Tarot",headline:"Cards ke zariye apne sawaal par gaur karein",caption:"Cards ke symbols ko samjhein aur unse jude sawaalon par sochein. Ise verified prediction ya professional advice na maanein.",image:"Tarot card ka artwork",library:"Learning library dekhein",
    title:"Teen cards ka spread kaise padhein",steps:"Ek spread chunein aur sawaal likhein. Pehle shuffle karein, phir teen cards draw karke reveal karein. Har card ko uski position ke saath padhein.",
    positions:[
      ["Past / Present / Future","Sochein ki yeh haalaat kaise bane, ab kya ho raha hai aur aage ki kis possibility ke liye taiyaar ho sakte hain."],
      ["Love Clarity","Apni feelings, beech ki rukavat aur agli baatcheet par ek-ek karke gaur karein."],
      ["Career Path","Kaam ki current situation aur challenge pehchaanein, phir ek aisa agla kadam chunein jo aap le sakte hain."]
    ],deck:"Kaunse tarot cards draw ho sakte hain?",description:"Major Arcana ka ek card chunein. Dekhein ki upright aur reversed aane par aap kin sawaalon par soch sakte hain.",list:"Is reader ke cards",link:"Tarot ke saath sochne wale sawaal"
  },
  es: {
    eyebrow:"Tarot",headline:"Símbolos para explorar tu pregunta",caption:"Descubre los símbolos de las cartas y las preguntas que sugieren. La lectura no es una predicción verificada ni asesoramiento profesional.",image:"Ilustración decorativa de una carta de tarot",library:"Explorar la biblioteca",
    title:"Cómo leer una tirada de tres cartas",steps:"Elige una tirada, escribe una pregunta y selecciona Barajar, Sacar cartas y Revelar. Lee cada carta junto a su posición.",
    positions:[
      ["Pasado / Presente / Futuro","Piensa en qué dio forma a la situación, qué ocurre ahora y para qué posibilidad puedes prepararte."],
      ["Claridad en el amor","Corazón, Obstáculo y Orientación te invitan a expresar una emoción, reconocer una inquietud y pensar qué quieres conversar."],
      ["Camino profesional","Situación actual, Reto y Próximo paso te ayudan a describir una decisión laboral y elegir una acción concreta."]
    ],deck:"¿Qué cartas pueden salir?",description:"Elige un arcano mayor para ver las preguntas de reflexión que propone al derecho y en posición invertida.",list:"Cartas de esta baraja",link:"Preguntas para reflexionar con el tarot"
  }
} as const;

function useGuide(){
  const { locale, preview, previewEnabled, tr } = useLanguage();
  const display = tarotDisplayLocale(locale, previewEnabled ? preview?.code : undefined);
  return { display, lang:tarotLang(display), copy:guides[display], tr };
}

export function TarotServiceHeader() {
  const {copy,lang}=useGuide();
  return <div lang={lang}><EditorialServiceBanner eyebrow={copy.eyebrow} headline={copy.headline} caption={copy.caption} image="/naksharix/editorial-tarot.svg" imageAlt={copy.image} link="/learn" linkLabel={copy.library}/></div>;
}

export function TarotSpreadGuide() {
  const {copy,display,lang,tr}=useGuide();
  const orientation = (key: "upright" | "reversed") => display === "es" ? tarotSpanishLabels[key] : tr(key);
  return <section aria-labelledby="tarot-spread-guide" lang={lang} className="mx-auto mb-12 max-w-6xl px-4 sm:px-6">
    <RevealDetailsFragment idPrefix="tarot-card-" />
    <div className="rounded-3xl border border-[#e7cda3] nx-surface-panel p-5 nx-copy sm:p-8">
      <h2 id="tarot-spread-guide" className="font-cinzel text-2xl font-bold nx-accent-copy">{copy.title}</h2>
      <p className="mt-4 max-w-4xl leading-7 nx-muted-copy">{copy.steps}</p>
      <dl className="mt-5 grid gap-4 sm:grid-cols-3">
        {copy.positions.map(([title,description])=><div key={title}><dt className="font-semibold">{title}</dt><dd className="mt-2 text-sm leading-6 nx-muted-copy">{description}</dd></div>)}
      </dl>
      <h3 className="mt-6 border-t border-[#e7cda3]/70 pt-4 font-semibold">{copy.deck}</h3>
      <p className="mt-2 max-w-4xl text-sm leading-7 nx-muted-copy">{copy.description}</p>
      <ul aria-label={copy.list} className="mt-4 grid gap-x-6 sm:grid-cols-2">
        {tarotReferenceCards(display).map(card => (
          <li key={card.id} className="border-b border-[#e7cda3]/70">
            <details className="py-2 text-sm">
              <summary className="cursor-pointer py-1 font-semibold nx-accent-copy">{card.name}</summary>
              <dl id={card.id} tabIndex={-1} className="scroll-mt-24 space-y-3 py-3 leading-6">
                <div><dt className="font-semibold">{orientation("upright")}</dt><dd>{card.upright}</dd></div>
                <div><dt className="font-semibold">{orientation("reversed")}</dt><dd>{card.reversed}</dd></div>
              </dl>
            </details>
          </li>
        ))}
      </ul>
      <Link href="/blog/tarot-reflection" className="mt-6 inline-block text-sm font-semibold nx-accent-copy underline">{copy.link}</Link>
    </div>
  </section>;
}
