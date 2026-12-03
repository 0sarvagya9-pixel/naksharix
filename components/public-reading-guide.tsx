import Link from "next/link";
import { cookies } from "next/headers";
import { normalizeLocale } from "@/lib/i18n";

const resources = {
  love: {
    en: {
      heading: "How to read a weekly love horoscope",
      intro: "A weekly love horoscope offers general relationship themes for a selected zodiac sign or rashi. Treat it as a reflection prompt for the week, not a personal birth-chart calculation or a forecast of another person's choices.",
      questions: [
        ["Can a weekly love horoscope tell me whether someone is compatible with me?", "No. A shared sign alone cannot establish compatibility. Traditional Kundli matching considers both birth charts; even that interpretation is not a substitute for consent, communication or real-world compatibility."],
        ["How do I read my weekly love forecast?", "Select your zodiac sign for this week. Choose one communication prompt from the reading and use it to start a conversation or reflect on a boundary. If you are reading a weekly love horoscope for singles, use it to reflect on what you want from a first conversation and which boundaries matter to you."]
      ],
      links: [["/free-kundli", "Explore a free birth chart"], ["/kundli-matching", "Explore traditional Kundli matching"]]
    },
    hinglish: {
      heading: "Weekly love horoscope kaise padhein?",
      intro: "Weekly love horoscope chuni hui rashi ke liye relationship se jude general reflection points deta hai. Ise personal birth-chart calculation ya kisi doosre insaan ke decisions ki prediction na samjhein.",
      questions: [
        ["Kya weekly love horoscope compatibility bata sakta hai?", "Nahi. Sirf ek hi rashi hone se compatibility tay nahi hoti. Traditional Kundli matching mein dono birth charts dekhe jaate hain; woh bhi consent, communication aur real-life compatibility ka replacement nahi hai."],
        ["Is guidance ko kaise use karein?", "Apni rashi choose karein, communication aur relationship themes padhein aur ek practical step par sochain. Favorable dates ya symbolic advice ko guarantee na samjhein."]
      ],
      links: [["/free-kundli", "Free birth chart dekhein"], ["/kundli-matching", "Traditional Kundli matching dekhein"]]
    },
    hi: {
      heading: "साप्ताहिक प्रेम राशिफल कैसे पढ़ें?",
      intro: "साप्ताहिक प्रेम राशिफल चुनी हुई राशि के लिए संबंधों से जुड़े सामान्य चिंतन संकेत देता है। इसे व्यक्तिगत जन्मकुंडली की गणना या किसी दूसरे व्यक्ति के निर्णय की भविष्यवाणी न समझें।",
      questions: [
        ["क्या केवल राशि से प्रेम अनुकूलता तय हो सकती है?", "नहीं। पारंपरिक कुंडली मिलान में दोनों जन्मकुंडलियों पर विचार किया जाता है। यह भी सहमति, संवाद और वास्तविक जीवन की अनुकूलता का विकल्प नहीं है।"],
        ["इस मार्गदर्शन का उपयोग कैसे करें?", "अपनी राशि चुनें, संवाद और संबंधों के संकेत पढ़ें और एक व्यावहारिक कदम पर विचार करें। शुभ तिथि या सांकेतिक सलाह को गारंटी न समझें।"]
      ],
      links: [["/hi/free-kundli", "मुफ्त जन्मकुंडली देखें"], ["/hi/kundli-milan", "पारंपरिक कुंडली मिलान देखें"]]
    }
  },
  numerology: {
    en: {
      heading: "What is a numerology reading?",
      intro: "A numerology reading interprets numbers derived from a birth date or a written name within a traditional symbolic system. The arithmetic can be checked, but symbolic interpretations are not scientifically established predictions of health, wealth, personality or relationships.",
      questions: [
        ["How are the main birth-date numbers calculated?", "Moolank commonly reduces the day of birth; Life Path or Bhagyank reduces the digits of the full birth date. For example, a birth day of 24 gives 2 + 4 = 6 under the usual single-digit reduction."],
        ["Is a Name Number the same as a Lo Shu grid?", "No. The Name Number uses letter values, while the Lo Shu grid places birth-date digits into nine positions. Different spelling conventions and numerical mappings can change a result, so check the method before comparing readings."]
      ],
      links: [["/free-calculators/name-number-calculator", "Name Number calculator and worked example"], ["/free-calculators/lo-shu-grid-calculator", "Lo Shu grid calculator and method"]]
    },
    hinglish: {
      heading: "Numerology reading kya hoti hai?",
      intro: "Numerology reading birth date ya likhe hue naam se milne wale numbers ki traditional symbolic interpretation hai. Arithmetic verify ki ja sakti hai, lekin symbolic interpretations health, wealth, personality ya relationships ki scientifically proven predictions nahi hain.",
      questions: [
        ["Birth date se main numbers kaise nikalte hain?", "Moolank aam taur par birth day ke digits ko reduce karta hai; Life Path ya Bhagyank poori birth date ke digits ko reduce karta hai. Misal ke liye, 24 tareekh ka Moolank usual single-digit reduction se 2 + 4 = 6 hota hai."],
        ["Kya Name Number aur Lo Shu grid same hain?", "Nahi. Name Number letter values use karta hai, jabki Lo Shu grid birth-date digits ko nau positions mein rakhta hai. Spelling aur numerical mapping badalne se result alag ho sakta hai, isliye readings compare karne se pehle method check karein."]
      ],
      links: [["/free-calculators/name-number-calculator", "Name Number calculator aur worked example"], ["/free-calculators/lo-shu-grid-calculator", "Lo Shu grid calculator aur method"]]
    },
    hi: {
      heading: "अंक ज्योतिष रीडिंग क्या है?",
      intro: "अंक ज्योतिष रीडिंग जन्मतिथि या लिखे गए नाम से प्राप्त अंकों की एक पारंपरिक सांकेतिक व्याख्या है। गणना की जाँच की जा सकती है, लेकिन इसकी व्याख्याएँ स्वास्थ्य, धन, व्यक्तित्व या संबंधों की वैज्ञानिक रूप से प्रमाणित भविष्यवाणियाँ नहीं हैं।",
      questions: [
        ["जन्मतिथि से मुख्य अंक कैसे निकाले जाते हैं?", "मूलांक में सामान्यतः जन्म के दिन के अंकों का योग किया जाता है, जबकि भाग्यांक में पूरी जन्मतिथि के अंकों का योग किया जाता है। उदाहरण के लिए, 24 तारीख का मूलांक 2 + 4 = 6 है।"],
        ["क्या नामांक और लो शू ग्रिड समान हैं?", "नहीं। नामांक में अक्षरों के अंक-मूल्य लिए जाते हैं, जबकि लो शू ग्रिड में जन्मतिथि के अंक नौ स्थानों में रखे जाते हैं। अलग वर्तनी और गणना पद्धति से परिणाम बदल सकते हैं।"]
      ],
      links: [["/free-calculators/name-number-calculator", "नामांक कैलकुलेटर और उदाहरण (अंग्रेज़ी)"], ["/free-calculators/lo-shu-grid-calculator", "लो शू ग्रिड और गणना पद्धति (अंग्रेज़ी)"]]
    }
  }
} as const;

export async function PublicReadingGuide({ topic }: { topic: keyof typeof resources }) {
  const locale = normalizeLocale((await cookies()).get("naksharix-language")?.value);
  const content = resources[topic][locale];
  return (
    <section aria-labelledby={`reading-guide-${topic}`} className="mx-auto mb-12 max-w-6xl px-4 sm:px-6">
      <div className="rounded-3xl border border-[#e7cda3] nx-surface-panel p-5 nx-copy sm:p-8">
        <h2 id={`reading-guide-${topic}`} className="font-cinzel text-2xl font-bold nx-accent-copy">{content.heading}</h2>
        <p className="mt-4 max-w-4xl leading-7 nx-muted-copy">{content.intro}</p>
        {content.questions.map(([question, answer]) => (
          <div key={question} className="mt-5 border-t border-[#e7cda3]/70 pt-4">
            <h3 className="text-base font-semibold">{question}</h3>
            <p className="mt-2 max-w-4xl text-sm leading-7 nx-muted-copy">{answer}</p>
          </div>
        ))}
        <nav aria-label={({ en: "Related free resources", hi: "संबंधित मुफ्त संसाधन", hinglish: "Related free resources dekhein" } as const)[locale]} className="mt-6 flex flex-wrap gap-3 text-sm font-semibold">
          {content.links.map(([href, label]) => (
            <Link key={href} href={href} className="rounded-lg border border-[#dca956]/45 px-4 py-2 nx-accent-copy underline">{label}</Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
