import { manualReports, type ShopProduct } from "@/lib/manual-catalogue";
import { canonicalEntityId } from "@/lib/knowledge/entity-id";
import { blogPosts } from "@/lib/blog-content";
import { nakshatraDirectory } from "@/lib/nakshatra/directory";
import { nextTwoYearsPujaCalendar } from "@/lib/puja/observances";
import { zodiacSigns } from "@/lib/zodiac";
import { zodiacHomeCopy } from "@/lib/zodiac-home-copy";
import { horoscopePageConfig } from "@/lib/horoscope/constants";
import type { PublicSearchEntry, SearchText } from "./public-search";

const text = (en: string, hi: string, hinglish = en): SearchText => ({ en, hi, hinglish });
const hasSearchText = (value: unknown): value is SearchText => Boolean(value && typeof value === "object"
  && ["en", "hi", "hinglish"].every(locale => typeof (value as Record<string, unknown>)[locale] === "string"));

export const publicSearchTools: PublicSearchEntry[] = [
  { entityId: canonicalEntityId("page", "kundli"), href: "/kundli", calculator: { names: ["kundli", "kundali", "janam kundali", "birth chart", "kundli generator", "कुंडली"], free: true }, title: text("Free Kundli", "निःशुल्क कुंडली", "Free Kundli"), description: text("Generate a free Vedic Kundli by date of birth, using local birth time and birthplace too. View your birth chart, signs and Dasha.", "जन्म तिथि, स्थानीय समय और स्थान से ऑनलाइन कुंडली बनाएँ। अपनी राशि और दशा देखें।", "Janm ki tareekh, local samay aur jagah se online kundli banayein. Apni rashi aur dasha dekhein."), category: "tool", keywords: ["kundali", "janam patri", "birth chart", "chart reading", "chart analysis", "chart making", "कुण्डली"] },
  { entityId: canonicalEntityId("public-tool", "/horoscope/all-signs/today"), href: "/horoscope/all-signs/today", title: text("Today Horoscope", "आज का राशिफल", "Aaj ka Rashifal"), description: text("Read the daily reference for all twelve signs.", "सभी बारह राशियों का दैनिक संदर्भ पढ़ें।", "Sabhi 12 rashiyon ka daily reference padhein."), category: "tool", keywords: ["zodiac", "rashi", "rashifal"] },
  { entityId: canonicalEntityId("page", "matchmaking"), href: "/matchmaking", calculator: { names: ["kundli milan", "guna milan", "gun milan", "kundli matching", "janmakshar matching", "कुंडली मिलान", "गुण मिलान"] }, title: text("Kundli Milan", "कुंडली मिलान"), description: text("Compare two birth charts with the traditional 36-point Ashtakoota calculator.", "पारंपरिक अष्टकूट कैलकुलेटर से दो जन्म कुंडलियों का 36 गुणों पर मिलान करें।", "Paramparik Ashtakoota calculator se do janm kundliyon ke 36 gun milayein."), category: "tool", keywords: ["marriage", "guna", "gun milan", "vivah", "विवाह", "Janmakshar matching"] },
  { entityId: canonicalEntityId("page", "reports"), href: "/reports", title: text("Premium Reports", "प्रीमियम रिपोर्ट"), description: text("Explore personalized horoscope and birth-chart report topics, pricing and delivery details.", "उपलब्ध व्यक्तिगत रिपोर्ट के विषय और विवरण देखें।", "Available personalized reports ke topics aur details dekhein."), category: "tool" },
  { entityId: canonicalEntityId("public-tool", "/chatbot"), href: "/chatbot", title: text("AI Astrology Chat", "AI ज्योतिष चैट"), description: text("Explore the AI astrology conversation service.", "AI ज्योतिष संवाद सेवा देखें।", "AI astrology conversation service dekhein."), category: "tool" },
  { entityId: canonicalEntityId("page", "blog"), href: "/blog", title: text("Astrology Blog", "ज्योतिष ब्लॉग"), description: text("Read free educational guides and practical explainers.", "निःशुल्क शैक्षिक लेख और उपयोगी जानकारी पढ़ें।", "Free educational guides aur useful explainers padhein."), category: "tool" },
  { entityId: canonicalEntityId("page", "panchang"), href: "/panchang", title: text("Local Panchang", "स्थानीय पंचांग", "Aaj ka Panchang"), description: text("Check the daily calendar for your location.", "अपने स्थान के लिए दैनिक पंचांग देखें।", "Apni chuni jagah ke liye aaj ki Tithi, Nakshatra, Yoga, Karana aur anya Panchang details dekhein. Local parampara ke hisaab se dates aur timings alag ho sakti hain."), category: "tool", keywords: ["tithi", "muhurat", "नक्षत्र", "तिथि"] },
  { entityId: canonicalEntityId("page", "numerology"), href: "/numerology", title: text("Numerology", "अंक ज्योतिष", "Ank Jyotish"), description: text("Explore a numerology reading using your birth date and name, with number calculations and their limitations.", "जन्म तारीख और नाम पर आधारित अंक संदर्भ देखें।", "Birth date aur naam ke number references dekhein."), category: "tool", keywords: ["moolank", "bhagyank", "मूलांक", "भाग्यांक"] },
  { entityId: canonicalEntityId("page", "free-calculators"), href: "/free-calculators", title: text("Free Calculators", "निःशुल्क कैलकुलेटर"), description: text("Find name-number, Lo Shu, Moon-sign and other calculators.", "नामांक, लो शू, चंद्र राशि और अन्य कैलकुलेटर देखें।", "Name number, Lo Shu, Moon sign aur doosre calculators dekhein."), category: "tool" },
  { entityId: canonicalEntityId("page", "tarot"), href: "/tarot", title: text("Tarot Reading", "टैरो रीडिंग"), description: text("Explore tarot cards as reflective prompts.", "आत्मचिंतन के लिए टैरो कार्ड देखें।", "Reflection ke liye tarot cards dekhein."), category: "tool" },
  { entityId: canonicalEntityId("page", "consultation"), href: "/consultation", title: text("Consultations", "परामर्श", "Consultation"), description: text("Browse practitioner profiles, horoscope consultation formats and appointment availability.", "विशेषज्ञों के प्रोफ़ाइल और परामर्श की उपलब्धता देखें।", "Practitioner profiles aur consultation availability dekhein."), category: "tool" },
  { entityId: canonicalEntityId("page", "shop"), href: "/shop", title: text("Spiritual Shop", "आध्यात्मिक दुकान", "Spiritual Shop"), description: text("Browse Rudraksha, yantras, malas and symbolic accessories.", "रुद्राक्ष, यंत्र, माला और प्रतीकात्मक वस्तुएँ देखें।", "Rudraksha, yantra, mala aur symbolic accessories dekhein."), category: "tool" }
];

// These public guides answer navigational questions even when the term-placement DB is offline.
export const publicSearchGuides: PublicSearchEntry[] = [
  {
    entityId: canonicalEntityId("page", "numerology-monthly-horoscope"),
    href: horoscopePageConfig["numerology-monthly"].path,
    category: "article",
    title: horoscopePageConfig["numerology-monthly"].titles,
    description: {
      ...horoscopePageConfig["numerology-monthly"].subtitles,
      en: horoscopePageConfig["numerology-monthly"].metadata.description,
    },
    keywords: horoscopePageConfig["numerology-monthly"].metadata.keywords,
  },
  {
    entityId: canonicalEntityId("page", "learn"), href: "/learn", category: "article", keywords: ["Hindu astrology"],
    title: text("Learn Vedic astrology", "वैदिक ज्योतिष सीखें", "Vedic jyotish seekhein"),
    description: text("Start with free lessons on birth charts, Panchang, Nakshatras and Dashas.",
      "जन्म कुंडली, पंचांग, नक्षत्र और दशा पर शुरुआती पाठ पढ़ें।", "Kundli, Panchang, Nakshatra aur Dasha ke shuruaati lessons padhein."),
  },
  {
    entityId: canonicalEntityId("page", "weekly-horoscope"), href: "/weekly-horoscope", category: "article", keywords: [],
    title: text("Weekly horoscope", "साप्ताहिक राशिफल", "Weekly rashifal"),
    description: text("Read the weekly astrology guide for your sign.", "अपनी राशि के लिए सप्ताह का राशिफल पढ़ें।", "Apni rashi ka weekly horoscope padhein."),
  },
  {
    entityId: canonicalEntityId("page", "yearly-horoscope"), href: "/yearly-horoscope", category: "article", keywords: [],
    title: text("Yearly horoscope", "वार्षिक राशिफल", "Yearly rashifal"),
    description: text("Explore the annual astrology guide for each sign.", "हर राशि के लिए इस वर्ष का मार्गदर्शन पढ़ें।", "Har rashi ke liye is saal ka guide padhein."),
  },
  {
    entityId: canonicalEntityId("page", "grahan-2027"), href: "/hi/grahan-2027", category: "article", keywords: [],
    title: text("2027 eclipses in India (Hindi)", "भारत में 2027 के ग्रहण", "Bharat mein 2027 ke grahan"),
    description: text("Read the Hindi guide to the lunar and solar eclipses visible from India.",
      "भारत से दिखाई देने वाले चंद्र और सूर्य ग्रहण की तिथियाँ जानें।", "Bharat se dikhne wale Chandra aur Surya Grahan ki dates Hindi mein padhein."),
  },
  {
    entityId: canonicalEntityId("page", "free-kundli"), href: "/hi/free-kundli", category: "article",
    title: text("Free Janam Kundli in Hindi", "हिंदी में नि:शुल्क जन्म कुंडली", "Hindi mein free janam kundli"),
    description: text("Learn what you can read by date of birth alone and when a recorded birth time and place are needed for a Hindi birth chart.",
      "जन्म तारीख से क्या पढ़ सकते हैं और लग्न व भाव के लिए जन्म समय और स्थान क्यों चाहिए, जानें।",
      "Hindi kundali online kaise banayein aur birth time kab zaroori hai, padhein."),
    keywords: ["Kundali in Hindi", "जन्म कुंडली हिंदी में नि:शुल्क", "फ्री जन्म कुंडली", "free online Janam Kundli in Hindi reading"],
  },
  {
    entityId: canonicalEntityId("page", "kundli-matching"), href: "/kundli-matching", category: "article",
    title: text("Guna Milan and the 36-point score", "गुण मिलान और 36 अंकों का अर्थ", "Gun Milan score ka matlab"),
    description: text("Read how two birth charts are compared and what the Kundali matching score means for a marriage discussion.",
      "दो जन्म कुंडलियों की तुलना और गुण मिलान के अंकों का अर्थ समझें।", "Samjhein do kundliyon ka milan aur har koot ka score."),
    keywords: ["Guna Milan", "gun milan", "kundli gun milan", "kundali gun milan", "गुण मिलान"],
  },
  {
    entityId: canonicalEntityId("page", "weekly-love-horoscope"), href: "/weekly-love-horoscope", category: "article",
    title: text("Weekly love horoscope", "साप्ताहिक प्रेम राशिफल", "Weekly love rashifal"),
    description: text("Read this week’s relationship themes for a sign, including reflection questions for singles.",
      "अपनी राशि के लिए इस सप्ताह के संबंधों से जुड़े चिंतन के विषय पढ़ें।", "Is hafte apni rashi ki relationship themes padhein."),
    keywords: ["weekly love forecast", "love horoscope this week", "weekly love horoscope for singles"],
  },
  {
    entityId: canonicalEntityId("page", "puja-calendar"), href: "/puja-calendar", category: "article",
    title: text("Upcoming Puja calendar", "आगामी पूजा की तिथियाँ", "Aane wali puja ki dates"),
    description: text("Find the next listed puja date and its calendar source. Local festival observance may differ by city.",
      "सूची में अगली पूजा की तिथि और उसका पंचांग संदर्भ देखें।", "Agli listed pooja ki date aur uska calendar source dekhein."),
    keywords: ["next puja", "next pooja", "upcoming pujas", "hindu puja list", "puja dates"],
  },
  {
    entityId: canonicalEntityId("page", "kumbh-mela-2027"), href: "/kumbh-mela-2027", category: "article",
    title: text("Nashik and Trimbakeshwar Kumbh Mela 2027", "नाशिक और त्र्यंबकेश्वर कुंभ मेला 2027", "Nashik Kumbh Mela 2027"),
    description: text("Check the next Amrut Snan dates for each place against the official Maharashtra calendar.",
      "दोनों स्थानों की अमृत स्नान की तिथियाँ और महाराष्ट्र का आधिकारिक कैलेंडर देखें।", "Dono sthanon ki Amrut Snan dates aur official calendar dekhein."),
    keywords: ["Kumbh Mela next date", "next Kumbh Mela", "2027 Kumbh Mela", "Amrut Snan dates"],
  },
];

export function publicSearchCatalogue(products: readonly ShopProduct[], now: Date = new Date()): PublicSearchEntry[] {
  const calendarYears = new Set(nextTwoYearsPujaCalendar(now).events.map(event => event.date.slice(0, 4)));
  return [
    ...publicSearchTools,
    ...publicSearchGuides.map(guide => guide.href === "/puja-calendar"
      ? { ...guide, keywords: [...(guide.keywords ?? []), ...calendarYears] }
      : guide),
    ...nakshatraDirectory.map(({ slug, name, hindi, aliases }) => ({
      entityId: canonicalEntityId("nakshatra", slug), href: `/nakshatra/${slug}`, category: "article" as const,
      title: text(`${name} Nakshatra`, `${hindi} नक्षत्र`, `${name} Nakshatra`),
      description: text("Look up the four pada boundaries and the starting Dasha lord.",
        "चारों चरणों की सीमाएँ और पहली दशा का स्वामी देखें।", "Chaar padas ki boundaries aur pehli Dasha ka swami dekhein."),
      keywords: aliases,
    })),
    ...zodiacSigns.map(({ slug, name }) => ({
      entityId: canonicalEntityId("rashi", slug), href: `/horoscope/${slug}`, category: "article" as const,
      title: text(`${name} horoscope`, `${zodiacHomeCopy.hi.signs[slug]} राशिफल`, `${zodiacHomeCopy.hinglish.signs[slug]} rashifal`),
      description: text(`Read the daily horoscope for ${name} and explore this week’s theme.`,
        `${zodiacHomeCopy.hi.signs[slug]} राशि का दैनिक राशिफल और इस सप्ताह का विषय पढ़ें।`,
        `${zodiacHomeCopy.hinglish.signs[slug]} rashi ka daily rashifal aur is hafte ki theme padhein.`),
    })),
    ...manualReports.map(report => ({ entityId:canonicalEntityId("report",report.slug), href: `/reports/${report.slug}`, title: report.name, description: report.description, category: "report" as const, keywords: [report.category, report.slug] })),
    ...products.filter(product => product && product.status === "active" && typeof product.slug === "string"
      && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(product.slug) && hasSearchText(product.name) && hasSearchText(product.shortDescription))
      .map(product => ({ ...(typeof product.id==="string" && product.id.trim()===product.id && product.id ? {entityId:canonicalEntityId("product",product.id)} : {}), href: `/shop/${product.slug}`, title: product.name, description: product.shortDescription, category: "product" as const,
        keywords: [typeof product.category === "string" ? product.category : "", ...(Array.isArray(product.tags) ? product.tags.filter(tag => typeof tag === "string") : [])] })),
    ...blogPosts.map(post => ({ entityId:canonicalEntityId("article",post.slug), href: `/blog/${post.slug}`, title: text(post.title, post.title), description: text(post.description, post.description), category: "article" as const, keywords: [post.category, ...post.tags] }))
  ];
}
