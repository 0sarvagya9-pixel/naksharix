import { acceptedConceptAssets } from "@/lib/shop/accepted-concept-assets";
import { continuationConceptAssets } from "@/lib/shop/continuation-concept-assets";
import type { Locale } from "@/lib/i18n";
import { referencePhotoForProduct } from "@/lib/shop/real-photo-seeds";
import { marketPriceForSeed, formatSeedPrice } from "@/lib/shop/market-price-seeds";
import { validMerchantListing } from "@/lib/shop/merchant-feed.mjs";

export type CatalogueText = Record<Locale, string>;
export type ProductStatus = "active" | "inactive";
export type ProductGalleryImage = { url: string; alt: string; imageRights: "OWNED" | "LICENSED" | "SUPPLIER_AUTHORIZED"; evidenceUrl: string; credit?:string; licenseName?:string; licenseUrl?:string; conceptScope?: "closed packaging only"; };
export type MerchantListing = { confirmed: true; identifiers: "assigned" | "none"; brand?: string; mpn?: string; gtin?: string };
export type ShopProduct = {
  /** Administrator attests an exact, new, currently orderable physical item. */
  merchantListing?: MerchantListing;
  id: string;
  slug: string;
  category: string;
  purpose: string;
  name: CatalogueText;
  shortDescription: CatalogueText;
  longDescription: CatalogueText;
  imageUrl: string;
  /** Rights evidence is required for third-party hosted product imagery. */
  imageRights?: "OWNED" | "LICENSED" | "SUPPLIER_AUTHORIZED";
  imageEvidenceUrl?: string;
  imageAlt: CatalogueText;
  galleryImages?: ProductGalleryImage[];
  priceLabel: CatalogueText;
  /** Approved integer INR paise; absent means NOT PRICED or bookable. */
  unitPricePaise?: number | null;
  status: ProductStatus;
  featured: boolean;
  tags: string[];
  howToUse: CatalogueText;
  careNote: CatalogueText;
  disclaimer: CatalogueText;
  createdAt: string;
  updatedAt: string;
};

export type ManualReport = {
  slug: string;
  category: string;
  name: CatalogueText;
  description: CatalogueText;
  includes: Record<Locale, string[]>;
  who: Record<Locale, string[]>;
  required: Record<Locale, string[]>;
  preview: CatalogueText;
};

export const shopCategories = [
  { key: "rudraksha", en: "Rudraksha", hi: "रुद्राक्ष", hinglish: "Rudraksha" },
  { key: "gemstones", en: "Gemstones", hi: "रत्न", hinglish: "Gemstones" },
  { key: "bracelets", en: "Bracelets", hi: "ब्रेसलेट", hinglish: "Bracelets" },
  { key: "yantras", en: "Yantras", hi: "यंत्र", hinglish: "Yantras" },
  { key: "mala", en: "Mala", hi: "माला", hinglish: "Mala" },
  { key: "kavach", en: "Kavach / Combo", hi: "कवच / कॉम्बो", hinglish: "Kavach / Combo" },
  { key: "zodiac", en: "Zodiac Products", hi: "राशि उत्पाद", hinglish: "Zodiac Products" },
  { key: "report-remedy", en: "Report + Remedy Combo", hi: "रिपोर्ट + उपाय कॉम्बो", hinglish: "Report + Remedy Combo" },
  {"key":"crystals","en":"Crystals","hi":"क्रिस्टल","hinglish":"Crystals"},
  {"key":"puja-accessories","en":"Puja accessories","hi":"पूजा उपकरण","hinglish":"Puja accessories"},
  {"key":"puja-samagri","en":"Puja samagri","hi":"पूजा सामग्री","hinglish":"Puja samagri"},
  {"key":"puja-kits","en":"Puja kits","hi":"पूजा किट","hinglish":"Puja kits"},
  {"key":"idols","en":"Murtis & idols","hi":"मूर्तियाँ","hinglish":"Murtis & idols"},
  {"key":"vastu","en":"Vastu & decor","hi":"वास्तु और सजावट","hinglish":"Vastu & decor"},
  {"key":"books-gifts","en":"Books & gifts","hi":"पुस्तकें और उपहार","hinglish":"Books & gifts"}
] as const;

export const shopPurposes = ["Career", "Wealth", "Love", "Protection", "Focus", "Peace", "Health", "Spiritual Growth"] as const;
export const shopProductStorageKey = "naksharix-shop-products";

export const shopProducts: ShopProduct[] = [
  product("5-mukhi-rudraksha", "rudraksha", "Peace", "5 Mukhi Rudraksha", "५ मुखी रुद्राक्ष", "5 Mukhi Rudraksha", "A classic rudraksha for calm, discipline, and daily spiritual grounding.", "शांति, अनुशासन और दैनिक आध्यात्मिक स्थिरता के लिए पारंपरिक रुद्राक्ष।", "Calm, discipline aur daily spiritual grounding ke liye classic rudraksha."),
  product("7-mukhi-rudraksha", "rudraksha", "Wealth", "7 Mukhi Rudraksha", "७ मुखी रुद्राक्ष", "7 Mukhi Rudraksha", "A faith-based support item traditionally connected with prosperity discipline.", "समृद्धि अनुशासन से जुड़ा आस्था-आधारित सहयोगी साधन।", "Prosperity discipline se connected faith-based support item."),
  product("dhan-yog-bracelet", "bracelets", "Wealth", "Dhan Yog Bracelet", "धन योग ब्रेसलेट", "Dhan Yog Bracelet", "A symbolic bracelet for money focus, saving discipline, and steady intention.", "धन focus, saving discipline और स्थिर संकल्प के लिए प्रतीकात्मक ब्रेसलेट।", "Money focus, saving discipline aur steady intention ke liye symbolic bracelet."),
  product("amethyst-focus-bracelet", "bracelets", "Focus", "Amethyst Focus Bracelet", "एमेथिस्ट फोकस ब्रेसलेट", "Amethyst Focus Bracelet", "A reflective support bracelet for concentration, calm thinking, and study rhythm.", "एकाग्रता, शांत सोच और अध्ययन rhythm के लिए चिंतनात्मक सहयोग।", "Concentration, calm thinking aur study rhythm ke liye reflective support bracelet."),
  product("citrine-wealth-bracelet", "bracelets", "Wealth", "Citrine Wealth Bracelet", "सिट्रीन वेल्थ ब्रेसलेट", "Citrine Wealth Bracelet", "A bright prosperity-themed bracelet for confidence and practical money habits.", "आत्मविश्वास और practical money habits के लिए prosperity-themed ब्रेसलेट।", "Confidence aur practical money habits ke liye prosperity-themed bracelet."),
  product("black-tourmaline-protection", "bracelets", "Protection", "Black Tourmaline Protection Bracelet", "ब्लैक टूरमलाइन प्रोटेक्शन ब्रेसलेट", "Black Tourmaline Protection Bracelet", "A grounding bracelet traditionally used as a reminder of energetic boundaries.", "ऊर्जात्मक boundaries की याद दिलाने वाला grounding ब्रेसलेट।", "Energetic boundaries ke reminder ke roop mein grounding bracelet."),
  product("shri-yantra", "yantras", "Spiritual Growth", "Shri Yantra", "श्री यंत्र", "Shri Yantra", "A sacred geometry tool for devotion, focus, and prosperity intention.", "भक्ति, ध्यान और समृद्धि संकल्प के लिए sacred geometry साधन।", "Devotion, focus aur prosperity intention ke liye sacred geometry tool."),
  product("mahamrityunjaya-yantra", "yantras", "Health", "Mahamrityunjaya Yantra", "महामृत्युंजय यंत्र", "Mahamrityunjaya Yantra", "A devotional yantra for prayer, resilience, and reflective wellness support.", "प्रार्थना, धैर्य और wellness reflection के लिए devotional यंत्र।", "Prayer, resilience aur wellness reflection ke liye devotional yantra."),
  product("rudraksha-mala", "mala", "Peace", "Rudraksha Mala", "रुद्राक्ष माला", "Rudraksha Mala", "A mala for mantra practice, meditation rhythm, and devotional discipline.", "मंत्र अभ्यास, ध्यान rhythm और devotional discipline के लिए माला।", "Mantra practice, meditation rhythm aur devotional discipline ke liye mala."),
  product("zodiac-energy-bracelet", "zodiac", "Spiritual Growth", "Zodiac Energy Bracelet", "राशि एनर्जी ब्रेसलेट", "Zodiac Energy Bracelet", "A zodiac-themed bracelet selected as symbolic reflective support.", "राशि-आधारित प्रतीकात्मक चिंतनात्मक सहयोग के लिए ब्रेसलेट।", "Zodiac-themed symbolic reflective support bracelet."),
  product("career-growth-combo", "report-remedy", "Career", "Career Growth Remedy Combo", "करियर ग्रोथ उपाय कॉम्बो", "Career Growth Remedy Combo", "A report-aligned remedy bundle for focus, timing reflection, and work discipline.", "focus, timing reflection और work discipline के लिए report-aligned remedy bundle।", "Focus, timing reflection aur work discipline ke liye report-aligned remedy bundle."),
  product("relationship-harmony-combo", "kavach", "Love", "Relationship Harmony Combo", "संबंध सामंजस्य कॉम्बो", "Relationship Harmony Combo", "A gentle symbolic combo for communication, patience, and emotional balance.", "संवाद, धैर्य और भावनात्मक संतुलन के लिए gentle symbolic combo।", "Communication, patience aur emotional balance ke liye gentle symbolic combo.")
];

/** Approved expansion register NEW-001..NEW-100. Drafts only; no inferred stock, price, photos or identifiers. */
const expansionGroups:Array<[string,string,Array<[string,string,string]>]>=[
  [
    "rudraksha",
    "Spiritual Growth",
    [
      [
        "2 Mukhi Rudraksha",
        "दो मुखी रुद्राक्ष",
        "two-faced devotional bead"
      ],
      [
        "3 Mukhi Rudraksha",
        "तीन मुखी रुद्राक्ष",
        "three-faced devotional bead"
      ],
      [
        "4 Mukhi Rudraksha",
        "चार मुखी रुद्राक्ष",
        "four-faced bead for prayer and reflection"
      ],
      [
        "6 Mukhi Rudraksha",
        "छह मुखी रुद्राक्ष",
        "six-faced devotional bead"
      ],
      [
        "8 Mukhi Rudraksha",
        "आठ मुखी रुद्राक्ष",
        "eight-faced devotional bead"
      ],
      [
        "9 Mukhi Rudraksha",
        "नौ मुखी रुद्राक्ष",
        "nine-faced devotional bead"
      ],
      [
        "10 Mukhi Rudraksha",
        "दस मुखी रुद्राक्ष",
        "ten-faced devotional bead"
      ],
      [
        "11 Mukhi Rudraksha",
        "ग्यारह मुखी रुद्राक्ष",
        "eleven-faced devotional bead"
      ]
    ]
  ],
  [
    "mala",
    "Peace",
    [
      [
        "Tulsi Mala",
        "तुलसी माला",
        "tulsi wood prayer-bead strand"
      ],
      [
        "Sphatik Mala",
        "स्फटिक माला",
        "clear crystal prayer beads"
      ],
      [
        "Chandan Mala",
        "चंदन माला",
        "sandalwood prayer beads"
      ],
      [
        "Karungali Mala",
        "करुंगाली माला",
        "dark wood prayer beads"
      ],
      [
        "Kamal Gatta Mala",
        "कमल गट्टा माला",
        "lotus seed prayer beads"
      ],
      [
        "Vaijayanti Mala",
        "वैजयंती माला",
        "traditional Vaijayanti seed prayer beads"
      ]
    ]
  ],
  [
    "bracelets",
    "Spiritual Growth",
    [
      [
        "Pyrite Bracelet",
        "पाइराइट ब्रेसलेट",
        "brassy metallic-toned pyrite bead bracelet"
      ],
      [
        "Rose Quartz Bracelet",
        "रोज क्वार्ट्ज ब्रेसलेट",
        "pink rose quartz bead bracelet"
      ],
      [
        "Tiger Eye Bracelet",
        "टाइगर आई ब्रेसलेट",
        "golden-brown banded tiger eye bead bracelet"
      ],
      [
        "7 Chakra Bracelet",
        "सात चक्र ब्रेसलेट",
        "seven-colour chakra-themed bead bracelet"
      ],
      [
        "Green Aventurine Bracelet",
        "ग्रीन एवेंचुरिन ब्रेसलेट",
        "green aventurine bead bracelet"
      ],
      [
        "Lava Stone Bracelet",
        "लावा स्टोन ब्रेसलेट",
        "dark porous volcanic-stone bead bracelet"
      ],
      [
        "Sodalite Bracelet",
        "सोडालाइट ब्रेसलेट",
        "blue sodalite bead bracelet"
      ],
      [
        "Hematite Bracelet",
        "हेमेटाइट ब्रेसलेट",
        "metallic-grey hematite bead bracelet"
      ],
      [
        "Clear Quartz Bracelet",
        "क्लियर क्वार्ट्ज ब्रेसलेट",
        "clear quartz bead bracelet"
      ],
      [
        "Evil Eye Bracelet",
        "नज़र ब्रेसलेट",
        "decorative eye-motif bracelet"
      ]
    ]
  ],
  [
    "gemstones",
    "Spiritual Growth",
    [
      [
        "Ruby",
        "माणिक",
        "ruby gemstone for jewellery or collection"
      ],
      [
        "Pearl",
        "मोती",
        "pearl for jewellery or collection"
      ],
      [
        "Emerald",
        "पन्ना",
        "green emerald gemstone"
      ],
      [
        "Yellow Sapphire",
        "पुखराज",
        "yellow sapphire gemstone"
      ],
      [
        "Blue Sapphire",
        "नीलम",
        "blue sapphire gemstone"
      ],
      [
        "Hessonite",
        "गोमेद",
        "hessonite garnet gemstone"
      ],
      [
        "Cat’s Eye",
        "लहसुनिया",
        "cat's-eye effect gemstone"
      ],
      [
        "Opal",
        "ओपल",
        "opal gemstone"
      ],
      [
        "Garnet",
        "गार्नेट",
        "garnet gemstone"
      ]
    ]
  ],
  [
    "crystals",
    "Peace",
    [
      [
        "Raw Pyrite Stone",
        "कच्चा पाइराइट पत्थर",
        "rough pyrite mineral specimen"
      ],
      [
        "Amethyst Cluster",
        "एमेथिस्ट क्लस्टर",
        "purple crystal cluster"
      ],
      [
        "Rose Quartz Stones",
        "रोज क्वार्ट्ज पत्थर",
        "pink quartz decorative stones"
      ],
      [
        "Clear Quartz Point",
        "क्लियर क्वार्ट्ज पॉइंट",
        "point-shaped clear quartz specimen"
      ],
      [
        "Citrine Cluster",
        "सिट्रीन क्लस्टर",
        "yellow-toned crystal cluster"
      ],
      [
        "Selenite Plate",
        "सेलेनाइट प्लेट",
        "flat selenite decorative plate"
      ],
      [
        "Green Aventurine Crystal Tree",
        "ग्रीन एवेंचुरिन क्रिस्टल ट्री",
        "decorative tree with green stone chips"
      ],
      [
        "Seven Chakra Stone Set",
        "सात चक्र पत्थर सेट",
        "seven-colour stone collection"
      ]
    ]
  ],
  [
    "yantras",
    "Spiritual Growth",
    [
      [
        "Navgraha Yantra",
        "नवग्रह यंत्र",
        "Navagraha-themed devotional diagram"
      ],
      [
        "Kuber Yantra",
        "कुबेर यंत्र",
        "Kubera-themed devotional diagram"
      ],
      [
        "Ganesh Yantra",
        "गणेश यंत्र",
        "Ganesha-themed devotional diagram"
      ],
      [
        "Saraswati Yantra",
        "सरस्वती यंत्र",
        "Saraswati-themed devotional diagram"
      ],
      [
        "Surya Yantra",
        "सूर्य यंत्र",
        "Surya-themed devotional diagram"
      ],
      [
        "Shani Yantra",
        "शनि यंत्र",
        "Shani-themed devotional diagram"
      ],
      [
        "Vastu Yantra",
        "वास्तु यंत्र",
        "Vastu-themed geometric artwork"
      ],
      [
        "Baglamukhi Yantra",
        "बगलामुखी यंत्र",
        "Baglamukhi-themed devotional diagram"
      ],
      [
        "Durga Yantra",
        "दुर्गा यंत्र",
        "Durga-themed devotional diagram"
      ],
      [
        "Hanuman Yantra",
        "हनुमान यंत्र",
        "Hanuman-themed devotional diagram"
      ]
    ]
  ],
  [
    "puja-accessories",
    "Spiritual Growth",
    [
      [
        "Brass Puja Thali",
        "पीतल पूजा थाली",
        "brass ritual offering plate"
      ],
      [
        "Panchmukhi Diya",
        "पंचमुखी दीया",
        "five-wick ritual lamp"
      ],
      [
        "Copper Kalash",
        "तांबे का कलश",
        "copper ritual vessel"
      ],
      [
        "Puja Ghanti",
        "पूजा घंटी",
        "ritual hand bell"
      ],
      [
        "Panchpatra Set",
        "पंचपात्र सेट",
        "ritual water vessel and spoon set"
      ],
      [
        "Agarbatti Stand",
        "अगरबत्ती स्टैंड",
        "incense-stick holder"
      ],
      [
        "Puja Chowki",
        "पूजा चौकी",
        "raised devotional platform"
      ],
      [
        "Puja Aasan",
        "पूजा आसन",
        "mat for seated worship"
      ],
      [
        "Havan Kund",
        "हवन कुंड",
        "vessel for supervised ritual fire"
      ]
    ]
  ],
  [
    "puja-samagri",
    "Spiritual Growth",
    [
      [
        "Agarbatti Multipack",
        "अगरबत्ती मल्टीपैक",
        "multiple packs of incense sticks"
      ],
      [
        "Dhoop Cones",
        "धूप कोन",
        "cone-shaped incense"
      ],
      [
        "Cotton Batti Multipack",
        "रुई बत्ती मल्टीपैक",
        "multiple packs of cotton lamp wicks"
      ],
      [
        "Roli-Kumkum Set",
        "रोली-कुमकुम सेट",
        "ritual roli and kumkum powders"
      ],
      [
        "Mauli-Janeu Set",
        "मौली-जनेऊ सेट",
        "ritual thread and sacred-thread set"
      ],
      [
        "Chandan Paste",
        "चंदन लेप",
        "sandalwood-themed ritual paste"
      ],
      [
        "Dry Havan Samagri",
        "सूखी हवन सामग्री",
        "dry ritual-fire offering mixture"
      ],
      [
        "Chunri Set",
        "चुनरी सेट",
        "decorative devotional cloth set"
      ]
    ]
  ],
  [
    "puja-kits",
    "Spiritual Growth",
    [
      [
        "Daily Puja Kit",
        "दैनिक पूजा किट",
        "supplies for daily worship"
      ],
      [
        "Ganesh Puja Kit",
        "गणेश पूजा किट",
        "supplies for Ganesha worship"
      ],
      [
        "Lakshmi Puja Kit",
        "लक्ष्मी पूजा किट",
        "supplies for Lakshmi worship"
      ],
      [
        "Satyanarayan Puja Kit",
        "सत्यनारायण पूजा किट",
        "supplies for Satyanarayan worship"
      ],
      [
        "Rudrabhishek Kit",
        "रुद्राभिषेक किट",
        "supplies for Rudrabhishek"
      ],
      [
        "Navgraha Puja Kit",
        "नवग्रह पूजा किट",
        "supplies for Navagraha worship"
      ],
      [
        "Griha Pravesh Kit",
        "गृह प्रवेश किट",
        "supplies for house-entry ritual"
      ],
      [
        "Navratri Kit",
        "नवरात्रि किट",
        "supplies for Navratri worship"
      ],
      [
        "Hanuman Puja Kit",
        "हनुमान पूजा किट",
        "supplies for Hanuman worship"
      ],
      [
        "Saraswati Puja Kit",
        "सरस्वती पूजा किट",
        "supplies for Saraswati worship"
      ],
      [
        "Mahashivratri Kit",
        "महाशिवरात्रि किट",
        "supplies for Mahashivratri worship"
      ],
      [
        "Bhoomi Puja Kit",
        "भूमि पूजा किट",
        "supplies for Bhoomi Puja"
      ]
    ]
  ],
  [
    "idols",
    "Spiritual Growth",
    [
      [
        "Brass Ganesh Murti",
        "पीतल गणेश मूर्ति",
        "brass Ganesha devotional figurine"
      ],
      [
        "Lakshmi-Ganesh Set",
        "लक्ष्मी-गणेश सेट",
        "paired Lakshmi and Ganesha figurines"
      ],
      [
        "Hanuman Murti",
        "हनुमान मूर्ति",
        "Hanuman devotional figurine"
      ],
      [
        "Krishna Murti",
        "कृष्ण मूर्ति",
        "Krishna devotional figurine"
      ],
      [
        "Stone Shivling",
        "पत्थर शिवलिंग",
        "stone devotional Shivling"
      ],
      [
        "Durga Murti",
        "दुर्गा मूर्ति",
        "Durga devotional figurine"
      ]
    ]
  ],
  [
    "vastu",
    "Peace",
    [
      [
        "Brass Surya Wall Hanging",
        "पीतल सूर्य वॉल हैंगिंग",
        "sun-themed brass wall decoration"
      ],
      [
        "Copper Pyramid",
        "तांबे का पिरामिड",
        "pyramid-shaped copper decoration"
      ],
      [
        "Decorative Toran",
        "सजावटी तोरण",
        "decorative door garland"
      ],
      [
        "Evil Eye Hanging",
        "नज़र हैंगिंग",
        "traditional eye-motif hanging decoration"
      ],
      [
        "Crystal Tortoise",
        "क्रिस्टल कछुआ",
        "tortoise-shaped crystal-style decor"
      ],
      [
        "Mini Wooden Mandir",
        "मिनी लकड़ी का मंदिर",
        "compact wooden devotional shrine"
      ]
    ]
  ],
  [
    "books-gifts",
    "Focus",
    [
      [
        "Bhagavad Gita",
        "भगवद्गीता",
        "printed Bhagavad Gita edition"
      ],
      [
        "Hanuman Chalisa",
        "हनुमान चालीसा",
        "printed Hanuman Chalisa edition"
      ],
      [
        "2027 Printed Panchang",
        "२०२७ मुद्रित पंचांग",
        "printed 2027 Hindu almanac"
      ],
      [
        "Vedic Astrology Beginner Book",
        "वैदिक ज्योतिष प्रारंभिक पुस्तक",
        "introductory printed astrology book"
      ],
      [
        "Numerology Workbook",
        "अंक ज्योतिष अभ्यास पुस्तिका",
        "printed numerology practice workbook"
      ],
      [
        "Tarot Card Deck",
        "टैरो कार्ड डेक",
        "illustrated tarot cards for reflection"
      ],
      [
        "Astrology Planner",
        "ज्योतिष प्लानर",
        "astrology-themed planning journal"
      ],
      [
        "Zodiac Pendant",
        "राशि पेंडेंट",
        "zodiac-themed decorative pendant"
      ]
    ]
  ]
];
const expansionRules:Record<string,[string,string,string,string]>={
  "rudraksha": [
    "Confirm exact natural face count, origin, dimensions and stringing. Use for personal prayer, according to your tradition.",
    "मुखों की वास्तविक संख्या, मूल स्थान, आकार और धागे की पुष्टि करें। अपनी परंपरा के अनुसार प्रार्थना में उपयोग करें।",
    "Keep dry; avoid oils, chemicals and prolonged soaking.",
    "सूखा रखें; तेल, रसायन और लंबे समय तक भिगोने से बचें।"
  ],
  "mala": [
    "Confirm bead material, count, diameter, thread and length. Use for personal mantra counting.",
    "मनके की सामग्री, संख्या, व्यास, धागा और लंबाई की पुष्टि करें। जप के लिए उपयोग करें।",
    "Keep dry, store separately and avoid pulling the thread.",
    "सूखा और अलग रखें; धागे को खींचने से बचें।"
  ],
  "bracelets": [
    "Confirm stone identity, bead diameter, wrist size, treatment and fastening. Wear comfortably as jewellery.",
    "पत्थर की पहचान, मनके का व्यास, कलाई का आकार, उपचार और धागे की पुष्टि करें। आरामदायक आभूषण के रूप में पहनें।",
    "Remove before bathing; avoid chemicals, impact and overstretching.",
    "स्नान से पहले उतारें; रसायन, चोट और अधिक खिंचाव से बचें।"
  ],
  "gemstones": [
    "Confirm identity, treatment, natural or lab-grown status, carat, dimensions, cut and any independent lab report. Consult a jeweller for setting.",
    "रत्न की पहचान, उपचार, प्राकृतिक या प्रयोगशाला निर्मित स्थिति, कैरेट, आकार, कट और किसी प्रमाणपत्र की पुष्टि करें।",
    "Follow stone-specific care; avoid impact and chemicals.",
    "रत्न के अनुसार देखभाल करें; रसायन और चोट से बचें।"
  ],
  "crystals": [
    "Confirm mineral identity, treatment, specimen size, weight and finish. Display on a stable dry surface.",
    "खनिज की पहचान, उपचार, आकार, भार और फिनिश की पुष्टि करें। स्थिर सूखी सतह पर रखें।",
    "Keep away from moisture and heat; follow mineral-specific care.",
    "नमी और गर्मी से दूर रखें; खनिज के अनुसार देखभाल करें।"
  ],
  "yantras": [
    "Confirm exact sacred diagram, inscription, material, size and finish. Use respectfully for devotional practice.",
    "सटीक आकृति, लेख, सामग्री, आकार और फिनिश की पुष्टि करें। भक्ति में सम्मानपूर्वक उपयोग करें।",
    "Keep dry and avoid abrasive cleaners.",
    "सूखा रखें और घर्षणकारी क्लीनर से बचें।"
  ],
  "puja-accessories": [
    "Confirm material, dimensions, quantity and finish. Follow safe-use instructions; never leave flame unattended or near children or combustible objects.",
    "सामग्री, आकार, मात्रा और फिनिश की पुष्टि करें। सुरक्षित उपयोग की सूचना मानें; खुली लौ की देखरेख करें।",
    "Clean and dry after use; follow material-specific instructions.",
    "उपयोग के बाद साफ और सूखा करें; सामग्री की सूचना मानें।"
  ],
  "puja-samagri": [
    "Confirm ingredients, quantity, pack size and allergy/safety information. Burn incense only in ventilated supervised settings; do not ingest ritual supplies.",
    "सामग्री, मात्रा, पैक आकार और एलर्जी/सुरक्षा सूचना की पुष्टि करें। हवादार स्थान में देखरेख से धूप जलाएँ; पूजा सामग्री न खाएँ।",
    "Store sealed, dry and away from heat, children and pets.",
    "बंद सूखी जगह में गर्मी, बच्चों और पालतू पशुओं से दूर रखें।"
  ],
  "puja-kits": [
    "Confirm the exact included-item checklist, quantities, ingredients and ritual suitability with your priest or tradition. No priest booking is included unless explicitly specified.",
    "सभी शामिल वस्तुओं, मात्रा, सामग्री और अनुष्ठान की उपयुक्तता की पुष्टि करें। स्पष्ट विवरण के बिना पंडित बुकिंग शामिल नहीं है।",
    "Store components separately and follow individual safety guidance; supervise flames.",
    "सामग्री अलग रखें और सुरक्षा सूचना मानें; लौ की देखरेख करें।"
  ],
  "idols": [
    "Confirm depicted deity, material, dimensions, weight and exact finish. Place respectfully on a stable surface.",
    "देवता का स्वरूप, सामग्री, आकार, भार और फिनिश की पुष्टि करें। स्थिर सतह पर सम्मानपूर्वक रखें।",
    "Dust gently and avoid impact or harsh cleaners.",
    "धीरे धूल हटाएँ; चोट और कठोर क्लीनर से बचाएँ।"
  ],
  "vastu": [
    "Confirm material, dimensions, mounting requirements and contents. Treat as decor, not a guaranteed outcome.",
    "सामग्री, आकार, लगाने की आवश्यकता और वस्तुओं की पुष्टि करें। इसे सजावट मानें, परिणाम की गारंटी नहीं।",
    "Use stable placement or appropriate hardware; clean according to material.",
    "स्थिर स्थान या उचित फिटिंग का उपयोग करें; सामग्री के अनुसार साफ करें।"
  ],
  "books-gifts": [
    "Confirm publisher, edition, language, page/card count, dimensions and included accessories where applicable. Use for learning or decoration.",
    "लागू होने पर प्रकाशक, संस्करण, भाषा, पृष्ठ/कार्ड संख्या, आकार और शामिल वस्तुओं की पुष्टि करें। शैक्षिक या सजावटी उपयोग करें।",
    "Keep dry; protect printed surfaces and accessories.",
    "सूखा रखें और मुद्रित सतह व अन्य वस्तुएँ सुरक्षित रखें।"
  ]
};
/** Generated design concepts, never evidence of supplier inventory or stock. */
const legacyConceptGalleries:Record<string,string[]>={
  "nx-lava-stone-bracelet": [
    "/shop/concept-reference/lava-stone-bracelet/01-hero.jpg"
  ],
  "nx-pyrite-bracelet": [
    "/shop/concept-reference/pyrite-bracelet/01-hero.jpg",
    "/shop/concept-reference/pyrite-bracelet/02-angle.jpg",
    "/shop/concept-reference/pyrite-bracelet/03-detail.jpg",
    "/shop/concept-reference/pyrite-bracelet/04-side.jpg",
    "/shop/concept-reference/pyrite-bracelet/05-styled.jpg"
  ],
  "nx-rose-quartz-bracelet": [
    "/shop/concept-reference/rose-quartz-bracelet/01-hero.jpg",
    "/shop/concept-reference/rose-quartz-bracelet/02-angle.jpg",
    "/shop/concept-reference/rose-quartz-bracelet/03-pink-background.jpg",
    "/shop/concept-reference/rose-quartz-bracelet/04-directional-light.jpg",
    "/shop/concept-reference/rose-quartz-bracelet/05-warm-studio.jpg"
  ],
  "nx-tiger-eye-bracelet": [
    "/shop/concept-reference/tiger-eye-bracelet/01-hero.jpg",
    "/shop/concept-reference/tiger-eye-bracelet/02-angle.jpg",
    "/shop/concept-reference/tiger-eye-bracelet/03-marble.jpg",
    "/shop/concept-reference/tiger-eye-bracelet/04-studio.jpg",
    "/shop/concept-reference/tiger-eye-bracelet/05-styled.jpg"
  ],
  "nx-green-aventurine-bracelet": [
    "/shop/concept-reference/green-aventurine-bracelet/01-hero.jpg",
    "/shop/concept-reference/green-aventurine-bracelet/02-angle.jpg",
    "/shop/concept-reference/green-aventurine-bracelet/03-detail.jpg",
    "/shop/concept-reference/green-aventurine-bracelet/04-alt.jpg",
    "/shop/concept-reference/green-aventurine-bracelet/05-alt.jpg"
  ],
  "nx-7-chakra-bracelet": [
    "/shop/concept-reference/7-chakra-bracelet/01-hero.jpg",
    "/shop/concept-reference/7-chakra-bracelet/02-angle.jpg"
  ]
};
export const shopConceptReferenceImages: Record<string, string[]> = {
  ...legacyConceptGalleries,
  ...Object.fromEntries(Object.entries(continuationConceptAssets).map(([slug, assets]) => [slug, assets.map(image => image.url)])),
  ...Object.fromEntries(Object.entries(acceptedConceptAssets).map(([slug, assets]) => [slug, assets.map(image => image.url)]))
};

const conceptScopesByUrl = new Map(Object.values(continuationConceptAssets).flat().map(asset => [asset.url, asset.conceptScope]));
function conceptPhotos(name: string, urls: string[]): ProductGalleryImage[] {
  return urls.map((url, index) => {
    const conceptScope = conceptScopesByUrl.get(url);
    return {
    url,
    alt: conceptScope === "closed packaging only"
      ? "Packaging illustration for " + name + "; contents not shown; not actual supplier inventory"
      : name + " illustration " + (index + 1) + "; not actual supplier inventory",
    imageRights: "OWNED",
    evidenceUrl: "",
    ...(conceptScope ? { conceptScope } : {})
  }; });
}

export function earlierConceptImages(product: ShopProduct): string[] {
  const primary = acceptedConceptAssets[product.slug]?.[0]?.url;
  if (product.status !== "inactive" || product.id !== "nx-exp-" + product.slug.slice(3) ||
      !primary || product.imageUrl !== primary || product.imageRights || product.merchantListing) return [];
  return legacyConceptGalleries[product.slug] || [];
}
export function hasConceptReferenceImage(product:Pick<ShopProduct,"imageUrl"|"galleryImages">){return (product.galleryImages||[]).some(photo=>photo.conceptScope==="closed packaging only")||[product.imageUrl,...(product.galleryImages||[]).map(photo=>photo.url)].some(url=>url.includes("/shop/concept-reference/"));}
export const plannedShopProducts:ShopProduct[]=expansionGroups.flatMap(([category,purpose,items])=>items.map(([en,hi,description])=>{
 const slug="nx-"+en.toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
 const rule=expansionRules[category],date="2026-12-02T00:00:00.000Z";
 const references = conceptPhotos(en, shopConceptReferenceImages[slug] || []);
 return {id:"nx-exp-"+slug.slice(3),slug,category,purpose,name:{en,hi,hinglish:en},
 shortDescription:{en:"Planned "+description+".",hi:hi+" — प्रस्तावित उत्पाद।",hinglish:description+" — planned product."},
 longDescription:{en:"Planned catalogue item: "+description+". "+rule[0]+" Supplier specifications, exact photos, final price and availability must be confirmed before sale.",hi:hi+" — प्रस्तावित उत्पाद। "+rule[1]+" बिक्री से पहले वास्तविक फोटो, विक्रेता विवरण, कीमत और उपलब्धता की पुष्टि आवश्यक है।",hinglish:description+". "+rule[0]+" Sale se pehle actual photo, supplier details, final price aur availability verify karein."},
 imageUrl:references[0]?.url||"/shop/"+placeholderImageForCategory(category)+".svg",imageAlt:{en:"Illustrative category reference; exact "+en+" photo pending",hi:hi+" की वास्तविक फोटो बाकी है",hinglish:en+" actual photo pending"},
 galleryImages:references,unitPricePaise:null,priceLabel:{en:"Price pending",hi:"कीमत बाकी है",hinglish:"Price pending"},status:"inactive" as const,featured:false,tags:[category,"planned-launch"],
 howToUse:{en:rule[0],hi:rule[1],hinglish:rule[0]},careNote:{en:rule[2],hi:rule[3],hinglish:rule[2]},disclaimer:productDisclaimer(),createdAt:date,updatedAt:date};
}));
export function isExpansionProduct(product:Pick<ShopProduct,"id">){return product.id.startsWith("nx-exp-");}
export function isPublicShopProduct(product:ShopProduct){return product.status==="active"||(isExpansionProduct(product)&&product.status==="inactive");}
export const ownerStockTag = "owner-stock-20270102";
export function isConfirmedDirectProduct(product: ShopProduct) {
  return !product.merchantListing && product.tags?.includes(ownerStockTag) && plannedShopProducts.some(seed =>
    seed.id === product.id && seed.slug === product.slug && seed.category === product.category && seed.name.en === product.name.en);
}
export function isOrderableShopProduct(product:ShopProduct){return product.status==="active"&&Number.isSafeInteger(product.unitPricePaise)&&(product.unitPricePaise??0)>=100&&(!isExpansionProduct(product)||isConfirmedDirectProduct(product)||(!hasConceptReferenceImage(product)&&validMerchantListing(product.merchantListing)));}
export function mergePlannedShopProducts(existing:ShopProduct[]):ShopProduct[]{const ids=new Set(existing.map(item=>item.id)),slugs=new Set(existing.map(item=>item.slug));return [...existing,...plannedShopProducts.filter(item=>!ids.has(item.id)&&!slugs.has(item.slug))];}

/**
 * Refresh only untouched generated draft galleries on older saved snapshots.
 * The persisted product remains authoritative for commercial data and custom photos.
 * A blank image URL, a different name/category/slug, or any custom/photo-rights
 * metadata is an explicit opt-out. Never attach AI references to active products.
 */
export function refreshPlannedReferenceGallery(product:ShopProduct):ShopProduct {
  if (product.status !== "inactive" || product.merchantListing || product.imageRights || product.imageEvidenceUrl) return product;
  const seed = plannedShopProducts.find(item => item.id === product.id);
  if (!seed || seed.slug !== product.slug || seed.category !== product.category || seed.name.en !== product.name?.en) return product;
  const references = seed.galleryImages || [];
  const saved = product.galleryImages || [];
  if (!references.length) return product;
  if (saved.length === 0) {
    if (product.imageUrl !== "/shop/" + placeholderImageForCategory(seed.category) + ".svg") return product;
  } else {
    if (product.imageUrl !== saved[0].url) return product;
    const matchesPrefix = (gallery: ProductGalleryImage[]) => saved.every((photo, index) => {
      const expected = gallery[index];
      return expected && photo.url === expected.url && photo.alt === expected.alt &&
        photo.imageRights === expected.imageRights && photo.evidenceUrl === expected.evidenceUrl && photo.conceptScope === expected.conceptScope &&
        !photo.credit && !photo.licenseName && !photo.licenseUrl;
    });
    if (matchesPrefix(references)) {
      if (saved.length === references.length) return product;
    } else if (!matchesPrefix(conceptPhotos(seed.name.en, legacyConceptGalleries[seed.slug] || []))) {
      return product;
    }
  }
  return { ...product, imageUrl: references[0].url, galleryImages: references.map(photo => ({ ...photo })) };
}


export const manualReports: ManualReport[] = [
  report("premium-kundli", "Kundli", "Premium Personalized Kundli Report", "प्रीमियम व्यक्तिगत कुंडली रिपोर्ट", "Premium Personalized Kundli Report"),
  report("couple-kundli", "Matching", "Couple Kundli / Match Making Report", "कपल कुंडली / मिलान रिपोर्ट", "Couple Kundli / Match Making Report"),
  report("career-report", "Career", "Career Report", "करियर रिपोर्ट", "Career Report"),
  report("wealth-report", "Wealth", "Wealth Report", "धन रिपोर्ट", "Wealth Report"),
  report("love-report", "Relationship", "Love / Relationship Report", "प्रेम / संबंध रिपोर्ट", "Love / Relationship Report"),
  report("baby-name-report", "Name", "Baby Name Report", "बेबी नाम रिपोर्ट", "Baby Name Report"),
  report("sade-sati-report", "Transit", "Sade Sati Report", "साढ़े साती रिपोर्ट", "Sade Sati Report"),
  report("manglik-kaal-sarp-report", "Dosha", "Manglik / Kaal Sarp Report", "मांगलिक / काल सर्प रिपोर्ट", "Manglik / Kaal Sarp Report"),
  report("numerology-lo-shu-report", "Numerology", "Numerology + Lo Shu Report", "अंक ज्योतिष + लो शू रिपोर्ट", "Numerology + Lo Shu Report"),
  report("name-correction-report", "Name", "Name Correction Report", "नाम सुधार रिपोर्ट", "Name Correction Report"),
  report("yearly-horoscope-report", "Yearly", "Yearly Horoscope Report", "वार्षिक राशिफल रिपोर्ट", "Yearly Horoscope Report"),
  report("transit-report", "Transit", "Transit Report", "गोचर रिपोर्ट", "Transit Report"),
  report("rahu-ketu-report", "Transit", "Rahu Ketu Report", "राहु केतु रिपोर्ट", "Rahu Ketu Report"),
  report("jupiter-transit-report", "Transit", "Jupiter Transit Report", "गुरु गोचर रिपोर्ट", "Jupiter Transit Report"),
  report("fortune-report", "Fortune", "Fortune Report", "भाग्य रिपोर्ट", "Fortune Report")
];

export function getManualReport(slug: string) {
  return manualReports.find((item) => item.slug === slug || legacyReportSlugs[slug] === item.slug);
}

export function categoryLabel(category: string, locale: Locale) {
  const match = shopCategories.find((item) => item.key === category);
  return match ? match[locale] : category;
}

export function normalizeShopProducts(value: unknown): ShopProduct[] {
  if (!Array.isArray(value)) return shopProducts;
  const normalized = value
    .map((item) => normalizeShopProduct(item))
    .filter((item): item is ShopProduct => Boolean(item));
  return normalized.length ? normalized : shopProducts;
}

export function emptyShopProduct(): ShopProduct {
  const now = new Date().toISOString();
  return {
    id: "",
    slug: "",
    category: shopCategories[0].key,
    purpose: shopPurposes[0],
    name: text(""),
    shortDescription: text(""),
    longDescription: text(""),
    imageUrl: "",
    imageAlt: text(""),
    galleryImages: [],
    unitPricePaise: null,
    priceLabel: {
      en: "Price on request",
      hi: "Price on request",
      hinglish: "Price on request"
    },
    status: "active",
    featured: false,
    tags: [],
    howToUse: text(""),
    careNote: text(""),
    disclaimer: productDisclaimer(),
    createdAt: now,
    updatedAt: now
  };
}

function product(id: string, category: string, purpose: string, en: string, hi: string, hinglish: string, descEn: string, descHi: string, descHinglish: string): ShopProduct {
  const now = "2026-05-24T00:00:00.000Z";
  const marketPricePaise = marketPriceForSeed(id);
  const purposeTag = purpose.toLowerCase().replace(/\s+/g, "-");
  return {
    id,
    slug: id,
    category,
    purpose,
    name: { en, hi, hinglish },
    shortDescription: { en: descEn, hi: descHi, hinglish: descHinglish },
    longDescription: {
      en: `${descEn} It is offered as a reflective, faith-based catalogue item and should be selected with guidance, practical judgment, and personal comfort.`,
      hi: `${descHi} इसे चिंतनात्मक, आस्था-आधारित catalogue item के रूप में देखें और guidance, practical judgment और personal comfort के साथ चुनें।`,
      hinglish: `${descHinglish} Ise reflective, faith-based catalogue item ke roop mein dekhein aur guidance, practical judgment aur personal comfort ke saath choose karein.`
    },
    imageUrl: referencePhotoForProduct(id)?.url || `/shop/${id}-illustration.svg`,
    imageRights: referencePhotoForProduct(id) ? "LICENSED" : undefined,
    imageEvidenceUrl: referencePhotoForProduct(id)?.evidenceUrl,
    imageAlt: { en: referencePhotoForProduct(id)?.alt || `${en} product visual`, hi: referencePhotoForProduct(id)?.alt || `${hi} उत्पाद visual`, hinglish: referencePhotoForProduct(id)?.alt || `${hinglish} product visual` },
    galleryImages: referencePhotoForProduct(id) ? [referencePhotoForProduct(id)!] : [],
    unitPricePaise: marketPricePaise,
    priceLabel: {
      en: marketPricePaise === null ? "Price on request" : formatSeedPrice(marketPricePaise),
      hi: marketPricePaise === null ? "मूल्य उपलब्ध नहीं" : formatSeedPrice(marketPricePaise),
      hinglish: marketPricePaise === null ? "Price on request" : formatSeedPrice(marketPricePaise)
    },
    status: "active",
    featured: ["5-mukhi-rudraksha", "dhan-yog-bracelet", "shri-yantra", "career-growth-combo"].includes(id),
    tags: [category, purposeTag],
    howToUse: {
      en: "May support mindful practice, intention-setting, and a calmer routine when used with practical judgment.",
      hi: "व्यावहारिक समझ के साथ उपयोग करने पर mindful practice, संकल्प और शांत routine में सहयोगी माना जा सकता है।",
      hinglish: "Practical judgment ke saath use karne par mindful practice, intention-setting aur calm routine ko support kar sakta hai."
    },
    careNote: {
      en: "Keep it clean and dry. Use respectfully as a faith-based support item, not as a guarantee.",
      hi: "इसे साफ और सूखा रखें। इसे आस्था-आधारित सहयोग के रूप में उपयोग करें, guarantee के रूप में नहीं।",
      hinglish: "Ise clean aur dry rakhein. Faith-based support ke roop mein use karein, guarantee ke roop mein nahi."
    },
    disclaimer: productDisclaimer(),
    createdAt: now,
    updatedAt: now
  };
}

function normalizeShopProduct(item: unknown): ShopProduct | null {
  if (!item || typeof item !== "object") return null;
  const source = item as Partial<ShopProduct> & { description?: CatalogueText; support?: CatalogueText; care?: CatalogueText };
  const name = safeText(source.name);
  const id = safeString(source.id || source.slug || name.en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""));
  if (!id || !name.en) return null;
  const now = new Date().toISOString();
  const priceLabel = safeText(source.priceLabel);
  const disclaimer = safeText(source.disclaimer);
  return {
    id,
    slug: safeString(source.slug) || id,
    category: safeString(source.category) || shopCategories[0].key,
    purpose: safeString(source.purpose) || shopPurposes[0],
    name,
    shortDescription: safeText(source.shortDescription || source.description),
    longDescription: safeText(source.longDescription || source.shortDescription || source.description),
    imageUrl: safeString(source.imageUrl),
    imageRights: ["OWNED", "LICENSED", "SUPPLIER_AUTHORIZED"].includes(source.imageRights || "") ? source.imageRights : undefined,
    imageEvidenceUrl: safeString(source.imageEvidenceUrl) || undefined,
    imageAlt: safeText(source.imageAlt || source.name),
    galleryImages: Array.isArray(source.galleryImages)
      ? source.galleryImages.filter((entry): entry is ProductGalleryImage => {
          if (!entry || typeof entry !== "object") return false;
          const image = entry as Partial<ProductGalleryImage>;
          const url = safeString(image.url);
          const local = url.startsWith("/") && !url.startsWith("//") && !url.includes("\\");
          const external = /^https:\/\//i.test(url);
          return Boolean(local || (external && image.imageRights && /^https:\/\//i.test(image.evidenceUrl || "")));
        }).slice(0, 8).map(image => ({
          url: image.url,
          alt: safeString(image.alt) || name.en,
          imageRights: image.imageRights || "OWNED",
          evidenceUrl: safeString(image.evidenceUrl),
          credit: safeString(image.credit) || undefined,
          licenseName: safeString(image.licenseName) || undefined,
          licenseUrl: safeString(image.licenseUrl) || undefined,
          ...(image.conceptScope === "closed packaging only" ? { conceptScope: image.conceptScope } : {})
        }))
      : [],
    priceLabel: priceLabel.en ? priceLabel : text("Price on request"),
    unitPricePaise: Number.isSafeInteger(source.unitPricePaise) && (source.unitPricePaise as number) > 0 && (source.unitPricePaise as number) <= 100000000 ? source.unitPricePaise : null,
    merchantListing: source.status !== "inactive" && validMerchantListing(source.merchantListing) ? source.merchantListing : undefined,
    status: source.status === "inactive" ? "inactive" : "active",
    featured: Boolean(source.featured),
    tags: Array.isArray(source.tags) ? source.tags.map((tag) => safeString(tag)).filter(Boolean) : [],
    howToUse: safeText(source.howToUse || source.support),
    careNote: safeText(source.careNote || source.care),
    disclaimer: disclaimer.en ? disclaimer : productDisclaimer(),
    createdAt: safeString(source.createdAt) || now,
    updatedAt: safeString(source.updatedAt) || now
  };
}

function productDisclaimer(): CatalogueText {
  return {
    en: "Spiritual products are faith-based and reflective support tools. They do not guarantee outcomes and do not replace medical, legal, financial, or professional advice.",
    hi: "आध्यात्मिक उत्पाद आस्था-आधारित और चिंतनात्मक सहयोग के साधन हैं। ये परिणामों की गारंटी नहीं देते और चिकित्सा, कानूनी, वित्तीय या पेशेवर सलाह का विकल्प नहीं हैं।",
    hinglish: "Spiritual products faith-based aur reflective support tools hain. Ye guaranteed outcomes nahi dete aur medical, legal, financial ya professional advice ka replacement nahi hain."
  };
}

function placeholderImageForCategory(category: string) {
  if (category === "rudraksha") return "rudraksha-placeholder";
  if (category === "gemstones") return "gemstone-placeholder";
  if (category === "bracelets" || category === "zodiac") return "bracelet-placeholder";
  if (category === "yantras") return "yantra-placeholder";
  if (category === "mala") return "mala-placeholder";
  return "combo-placeholder";
}

function text(value: string): CatalogueText {
  return { en: value, hi: value, hinglish: value };
}

function safeText(value: unknown): CatalogueText {
  if (!value || typeof value !== "object") return text("");
  const source = value as Partial<CatalogueText>;
  const en = safeString(source.en || source.hinglish || source.hi);
  return {
    en,
    hi: safeString(source.hi || en),
    hinglish: safeString(source.hinglish || en)
  };
}

function safeString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function report(slug: string, category: string, en: string, hi: string, hinglish: string): ManualReport {
  return {
    slug,
    category,
    name: { en, hi, hinglish },
    description: {
      en: `${en} prepared manually for deeper reflective guidance using the details you share.`,
      hi: `${hi} आपके साझा किए गए विवरणों के आधार पर गहरे चिंतनात्मक मार्गदर्शन के लिए मैन्युअल रूप से तैयार की जाती है।`,
      hinglish: `${hinglish} aapke shared details ke basis par deeper reflective guidance ke liye manually prepare hoti hai.`
    },
    includes: {
      en: ["Personalized analysis", "Key strengths and caution areas", "Practical guidance", "Gentle remedies or reflection prompts"],
      hi: ["व्यक्तिगत विश्लेषण", "मुख्य strengths और caution areas", "व्यावहारिक मार्गदर्शन", "सरल उपाय या reflection prompts"],
      hinglish: ["Personalized analysis", "Key strengths aur caution areas", "Practical guidance", "Gentle remedies ya reflection prompts"]
    },
    who: {
      en: ["Users seeking deeper clarity", "Families reviewing important decisions", "Anyone who wants a calm written report"],
      hi: ["गहरी स्पष्टता चाहने वाले users", "महत्वपूर्ण निर्णय review करने वाले परिवार", "शांत लिखित report चाहने वाले लोग"],
      hinglish: ["Deeper clarity chahne wale users", "Important decisions review karne wali families", "Calm written report chahne wale log"]
    },
    required: {
      en: slug === "couple-kundli" ? ["Bride details", "Groom details", "Main relationship question"] : slug === "name-correction-report" ? ["Current name", "Date of birth", "Preferred language"] : ["Name", "Date of birth", "Time of birth", "Birth place", "Main question"],
      hi: slug === "couple-kundli" ? ["वधू विवरण", "वर विवरण", "मुख्य संबंध प्रश्न"] : slug === "name-correction-report" ? ["वर्तमान नाम", "जन्म तिथि", "पसंदीदा भाषा"] : ["नाम", "जन्म तिथि", "जन्म समय", "जन्म स्थान", "मुख्य प्रश्न"],
      hinglish: slug === "couple-kundli" ? ["Bride details", "Groom details", "Main relationship question"] : slug === "name-correction-report" ? ["Current name", "Date of birth", "Preferred language"] : ["Name", "Date of birth", "Time of birth", "Birth place", "Main question"]
    },
    preview: {
      en: "A premium written report with structured sections, calm guidance, and practical next steps.",
      hi: "संरचित sections, शांत guidance और practical next steps के साथ premium written report।",
      hinglish: "Structured sections, calm guidance aur practical next steps ke saath premium written report."
    }
  };
}

const legacyReportSlugs: Record<string, string> = {
  "kundli-pro": "premium-kundli",
  "marriage-report": "couple-kundli",
  "finance-report": "wealth-report",
  "health-report": "premium-kundli",
  "yearly-ai": "yearly-horoscope-report",
  "numerology-report": "numerology-lo-shu-report"
};
