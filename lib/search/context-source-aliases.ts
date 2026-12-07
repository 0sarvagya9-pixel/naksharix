// Attested source names; explicit subject context and preview gate are mandatory.
// Provenance and semantic holds: docs/seo-context-alias-sources.json.
export type ContextSourceAlias = {
  sourceTitle: string;
  family: "tarot-card" | "rashi" | "tithi" | "nakshatra" | "graha" | "festival";
  target: string;
};
export const contextSourceAliases: Readonly<Record<string, readonly ContextSourceAlias[]>> = {
  "ar": [
    {
      "sourceTitle": "برج الاسد",
      "family": "rashi",
      "target": "leo"
    },
    {
      "sourceTitle": "برج التوأمان",
      "family": "rashi",
      "target": "gemini"
    },
    {
      "sourceTitle": "برج التوأمين",
      "family": "rashi",
      "target": "gemini"
    },
    {
      "sourceTitle": "برج الجدى",
      "family": "rashi",
      "target": "capricorn"
    },
    {
      "sourceTitle": "برج الرامي",
      "family": "rashi",
      "target": "sagittarius"
    },
    {
      "sourceTitle": "برج الرامي (فلك)",
      "family": "rashi",
      "target": "sagittarius"
    },
    {
      "sourceTitle": "برج حمل",
      "family": "rashi",
      "target": "aries"
    },
    {
      "sourceTitle": "جدى \"ابراج ونجوم\"",
      "family": "rashi",
      "target": "capricorn"
    },
    {
      "sourceTitle": "كارفا تشاوث",
      "family": "festival",
      "target": "Karwa Chauth"
    },
    {
      "sourceTitle": "كارفا شوث",
      "family": "festival",
      "target": "Karwa Chauth"
    }
  ],
  "as": [
    {
      "sourceTitle": "ভাই দুজ",
      "family": "festival",
      "target": "Bhai Dooj"
    },
    {
      "sourceTitle": "ষঠ পূজা",
      "family": "festival",
      "target": "Chhath Puja"
    }
  ],
  "be": [
    {
      "sourceTitle": "Вадаліў",
      "family": "rashi",
      "target": "aquarius"
    }
  ],
  "bg": [
    {
      "sourceTitle": "Магьосникът",
      "family": "tarot-card",
      "target": "the-magician"
    }
  ],
  "bho": [
    {
      "sourceTitle": "करवा चउथ",
      "family": "festival",
      "target": "Karwa Chauth"
    },
    {
      "sourceTitle": "गणेश चतुर्थी",
      "family": "festival",
      "target": "Ganesh Chaturthi Puja"
    },
    {
      "sourceTitle": "छठ पर्व",
      "family": "festival",
      "target": "Chhath Puja"
    },
    {
      "sourceTitle": "दशहरा",
      "family": "festival",
      "target": "Dussehra / Vijayadashami"
    },
    {
      "sourceTitle": "दसहरा",
      "family": "festival",
      "target": "Dussehra / Vijayadashami"
    },
    {
      "sourceTitle": "बुद्ध जयंती",
      "family": "festival",
      "target": "Buddha Purnima"
    },
    {
      "sourceTitle": "मौनी अमावस्या",
      "family": "festival",
      "target": "Mauni Amavasya"
    },
    {
      "sourceTitle": "राम नउमी",
      "family": "festival",
      "target": "Ram Navami Puja"
    },
    {
      "sourceTitle": "राम नवमी",
      "family": "festival",
      "target": "Ram Navami Puja"
    },
    {
      "sourceTitle": "विजयादशमी",
      "family": "festival",
      "target": "Dussehra / Vijayadashami"
    },
    {
      "sourceTitle": "होलिका दहन",
      "family": "festival",
      "target": "Holika Dahan"
    }
  ],
  "bn": [
    {
      "sourceTitle": "অমাবস্যা",
      "family": "tithi",
      "target": "amavasya"
    },
    {
      "sourceTitle": "অষ্টমী",
      "family": "tithi",
      "target": "ashtami"
    },
    {
      "sourceTitle": "চতুর্থী",
      "family": "tithi",
      "target": "chaturthi"
    },
    {
      "sourceTitle": "চতুর্দশী",
      "family": "tithi",
      "target": "chaturdashi"
    },
    {
      "sourceTitle": "জন্মাষ্টমী",
      "family": "festival",
      "target": "Krishna Janmashtami Puja"
    },
    {
      "sourceTitle": "তৃতীয়া",
      "family": "tithi",
      "target": "tritiya"
    },
    {
      "sourceTitle": "ত্রয়োদশী",
      "family": "tithi",
      "target": "trayodashi"
    },
    {
      "sourceTitle": "দশমী",
      "family": "tithi",
      "target": "dashami"
    },
    {
      "sourceTitle": "দ্বাদশী",
      "family": "tithi",
      "target": "dwadashi"
    },
    {
      "sourceTitle": "দ্বিতীয়া",
      "family": "tithi",
      "target": "dwitiya"
    },
    {
      "sourceTitle": "নবমী",
      "family": "tithi",
      "target": "navami"
    },
    {
      "sourceTitle": "পঞ্চমী",
      "family": "tithi",
      "target": "panchami"
    },
    {
      "sourceTitle": "ভ্রাতৃদ্বিতীয়া",
      "family": "festival",
      "target": "Bhai Dooj"
    },
    {
      "sourceTitle": "মিথুন রাশি",
      "family": "rashi",
      "target": "gemini"
    },
    {
      "sourceTitle": "মেষ রাশি",
      "family": "rashi",
      "target": "aries"
    },
    {
      "sourceTitle": "সপ্তমী",
      "family": "tithi",
      "target": "saptami"
    },
    {
      "sourceTitle": "হোলি",
      "family": "festival",
      "target": "Holi"
    }
  ],
  "ca": [
    {
      "sourceTitle": "El Món",
      "family": "tarot-card",
      "target": "the-world"
    },
    {
      "sourceTitle": "Gèminis",
      "family": "rashi",
      "target": "gemini"
    },
    {
      "sourceTitle": "La Torre",
      "family": "tarot-card",
      "target": "the-tower"
    },
    {
      "sourceTitle": "Pisces",
      "family": "rashi",
      "target": "pisces"
    }
  ],
  "de": [
    {
      "sourceTitle": "Das Rad des Schicksals",
      "family": "tarot-card",
      "target": "wheel-of-fortune"
    },
    {
      "sourceTitle": "Der Eremit",
      "family": "tarot-card",
      "target": "the-hermit"
    },
    {
      "sourceTitle": "Der Herrscher",
      "family": "tarot-card",
      "target": "the-emperor"
    },
    {
      "sourceTitle": "Der Magier",
      "family": "tarot-card",
      "target": "the-magician"
    },
    {
      "sourceTitle": "Der Mond",
      "family": "tarot-card",
      "target": "the-moon"
    },
    {
      "sourceTitle": "Der Narr",
      "family": "tarot-card",
      "target": "the-fool"
    },
    {
      "sourceTitle": "Der Stern",
      "family": "tarot-card",
      "target": "the-star"
    },
    {
      "sourceTitle": "Der Teufel",
      "family": "tarot-card",
      "target": "the-devil"
    },
    {
      "sourceTitle": "Der Tod",
      "family": "tarot-card",
      "target": "death"
    },
    {
      "sourceTitle": "Der Turm",
      "family": "tarot-card",
      "target": "the-tower"
    },
    {
      "sourceTitle": "Die Gerechtigkeit",
      "family": "tarot-card",
      "target": "justice"
    },
    {
      "sourceTitle": "Die Liebenden",
      "family": "tarot-card",
      "target": "the-lovers"
    },
    {
      "sourceTitle": "Die Sonne",
      "family": "tarot-card",
      "target": "the-sun"
    },
    {
      "sourceTitle": "Die Welt",
      "family": "tarot-card",
      "target": "the-world"
    }
  ],
  "es": [
    {
      "sourceTitle": "El Papa",
      "family": "tarot-card",
      "target": "the-hierophant"
    }
  ],
  "et": [
    {
      "sourceTitle": "Maag",
      "family": "tarot-card",
      "target": "the-magician"
    },
    {
      "sourceTitle": "Narr",
      "family": "tarot-card",
      "target": "the-fool"
    },
    {
      "sourceTitle": "Ülempreestrinna",
      "family": "tarot-card",
      "target": "the-high-priestess"
    }
  ],
  "eu": [
    {
      "sourceTitle": "Aztia",
      "family": "tarot-card",
      "target": "the-magician"
    },
    {
      "sourceTitle": "Dorrea",
      "family": "tarot-card",
      "target": "the-tower"
    },
    {
      "sourceTitle": "Enperadorea",
      "family": "tarot-card",
      "target": "the-emperor"
    },
    {
      "sourceTitle": "Enperatriza",
      "family": "tarot-card",
      "target": "the-empress"
    },
    {
      "sourceTitle": "Izarra",
      "family": "tarot-card",
      "target": "the-star"
    },
    {
      "sourceTitle": "Mundua",
      "family": "tarot-card",
      "target": "the-world"
    },
    {
      "sourceTitle": "Scorpius",
      "family": "rashi",
      "target": "scorpio"
    },
    {
      "sourceTitle": "Zoriaren Gurpila",
      "family": "tarot-card",
      "target": "wheel-of-fortune"
    }
  ],
  "fi": [
    {
      "sourceTitle": "Erakko",
      "family": "tarot-card",
      "target": "the-hermit"
    },
    {
      "sourceTitle": "Hallitsija",
      "family": "tarot-card",
      "target": "the-emperor"
    },
    {
      "sourceTitle": "Kohtuus",
      "family": "tarot-card",
      "target": "temperance"
    },
    {
      "sourceTitle": "Krapu",
      "family": "rashi",
      "target": "cancer"
    },
    {
      "sourceTitle": "Kuolema",
      "family": "tarot-card",
      "target": "death"
    },
    {
      "sourceTitle": "Kuu",
      "family": "tarot-card",
      "target": "the-moon"
    },
    {
      "sourceTitle": "Narri",
      "family": "tarot-card",
      "target": "the-fool"
    },
    {
      "sourceTitle": "Oikeudenmukaisuus",
      "family": "tarot-card",
      "target": "justice"
    },
    {
      "sourceTitle": "Paholainen",
      "family": "tarot-card",
      "target": "the-devil"
    },
    {
      "sourceTitle": "Tuomio",
      "family": "tarot-card",
      "target": "judgement"
    },
    {
      "sourceTitle": "Vaunut",
      "family": "tarot-card",
      "target": "the-chariot"
    },
    {
      "sourceTitle": "Voima",
      "family": "tarot-card",
      "target": "strength"
    },
    {
      "sourceTitle": "Ylipappi",
      "family": "tarot-card",
      "target": "the-hierophant"
    }
  ],
  "fr": [
    {
      "sourceTitle": "L'Empereur",
      "family": "tarot-card",
      "target": "the-emperor"
    },
    {
      "sourceTitle": "L'Étoile",
      "family": "tarot-card",
      "target": "the-star"
    },
    {
      "sourceTitle": "La Force",
      "family": "tarot-card",
      "target": "strength"
    },
    {
      "sourceTitle": "La Justice",
      "family": "tarot-card",
      "target": "justice"
    },
    {
      "sourceTitle": "La Mort",
      "family": "tarot-card",
      "target": "death"
    },
    {
      "sourceTitle": "Le Jugement",
      "family": "tarot-card",
      "target": "judgement"
    },
    {
      "sourceTitle": "Le Monde",
      "family": "tarot-card",
      "target": "the-world"
    },
    {
      "sourceTitle": "Le Pape",
      "family": "tarot-card",
      "target": "the-hierophant"
    },
    {
      "sourceTitle": "Le Pendu",
      "family": "tarot-card",
      "target": "the-hanged-man"
    },
    {
      "sourceTitle": "Le Soleil",
      "family": "tarot-card",
      "target": "the-sun"
    },
    {
      "sourceTitle": "Tempérance",
      "family": "tarot-card",
      "target": "temperance"
    }
  ],
  "gl": [
    {
      "sourceTitle": "Carneiro",
      "family": "rashi",
      "target": "aries"
    }
  ],
  "he": [
    {
      "sourceTitle": "הכהן הגדול",
      "family": "tarot-card",
      "target": "the-hierophant"
    },
    {
      "sourceTitle": "הכוהנת",
      "family": "tarot-card",
      "target": "the-high-priestess"
    },
    {
      "sourceTitle": "כוח",
      "family": "tarot-card",
      "target": "strength"
    }
  ],
  "it": [
    {
      "sourceTitle": "Il Mondo",
      "family": "tarot-card",
      "target": "the-world"
    },
    {
      "sourceTitle": "La Morte",
      "family": "tarot-card",
      "target": "death"
    },
    {
      "sourceTitle": "La Torre",
      "family": "tarot-card",
      "target": "the-tower"
    }
  ],
  "my": [
    {
      "sourceTitle": "တူ",
      "family": "rashi",
      "target": "libra"
    }
  ],
  "nb": [
    {
      "sourceTitle": "Ramavami",
      "family": "festival",
      "target": "Ram Navami Puja"
    }
  ],
  "nl": [
    {
      "sourceTitle": "De Dwaas",
      "family": "tarot-card",
      "target": "the-fool"
    }
  ],
  "nn": [
    {
      "sourceTitle": "Karva tsjauth",
      "family": "festival",
      "target": "Karwa Chauth"
    },
    {
      "sourceTitle": "Rama navami",
      "family": "festival",
      "target": "Ram Navami Puja"
    },
    {
      "sourceTitle": "Ramavami",
      "family": "festival",
      "target": "Ram Navami Puja"
    }
  ],
  "oc": [
    {
      "sourceTitle": "Aret",
      "family": "rashi",
      "target": "aries"
    }
  ],
  "or": [
    {
      "sourceTitle": "କରୱ।ଚୌଥ",
      "family": "festival",
      "target": "Karwa Chauth"
    },
    {
      "sourceTitle": "ଘୋଷ ଯାତ୍ରା",
      "family": "festival",
      "target": "Jagannath Rath Yatra"
    },
    {
      "sourceTitle": "ଦୂର୍ଗାଷ୍ଟମୀ",
      "family": "festival",
      "target": "Durga Ashtami Puja"
    },
    {
      "sourceTitle": "ମୌନି ଅମାବାସ୍ୟା",
      "family": "festival",
      "target": "Mauni Amavasya"
    },
    {
      "sourceTitle": "ମୌନୀ ଅମାବାସ୍ୟା",
      "family": "festival",
      "target": "Mauni Amavasya"
    },
    {
      "sourceTitle": "ଯମଦ୍ଵିତୀୟା",
      "family": "festival",
      "target": "Bhai Dooj"
    },
    {
      "sourceTitle": "ଶ୍ରୀଗୁଣ୍ଡିଚା ଯାତ୍ରା",
      "family": "festival",
      "target": "Jagannath Rath Yatra"
    }
  ],
  "pa": [
    {
      "sourceTitle": "ਕ੍ਰਿਸ਼ਨ ਜੈਅੰਤੀ",
      "family": "festival",
      "target": "Krishna Janmashtami Puja"
    },
    {
      "sourceTitle": "ਤੱਕੜੀ",
      "family": "rashi",
      "target": "libra"
    },
    {
      "sourceTitle": "ਦੁਸ਼ਹਿਰਾ",
      "family": "festival",
      "target": "Dussehra / Vijayadashami"
    },
    {
      "sourceTitle": "ਹਨੂੰਮਾਨ ਜਯੰਤੀ",
      "family": "festival",
      "target": "Hanuman Jayanti"
    }
  ],
  "pl": [
    {
      "sourceTitle": "Cesarz",
      "family": "tarot-card",
      "target": "the-emperor"
    },
    {
      "sourceTitle": "Cesarzowa",
      "family": "tarot-card",
      "target": "the-empress"
    },
    {
      "sourceTitle": "Diabeł",
      "family": "tarot-card",
      "target": "the-devil"
    },
    {
      "sourceTitle": "Eremita",
      "family": "tarot-card",
      "target": "the-hermit"
    },
    {
      "sourceTitle": "Ganeś Ćaturthi",
      "family": "festival",
      "target": "Ganesh Chaturthi Puja"
    },
    {
      "sourceTitle": "Gwiazda",
      "family": "tarot-card",
      "target": "the-star"
    },
    {
      "sourceTitle": "Karwa Chauth",
      "family": "festival",
      "target": "Karwa Chauth"
    },
    {
      "sourceTitle": "Kochankowie",
      "family": "tarot-card",
      "target": "the-lovers"
    },
    {
      "sourceTitle": "Koło Fortuny",
      "family": "tarot-card",
      "target": "wheel-of-fortune"
    },
    {
      "sourceTitle": "Księżyc",
      "family": "tarot-card",
      "target": "the-moon"
    },
    {
      "sourceTitle": "Mag",
      "family": "tarot-card",
      "target": "the-magician"
    },
    {
      "sourceTitle": "Moc",
      "family": "tarot-card",
      "target": "strength"
    },
    {
      "sourceTitle": "Papież",
      "family": "tarot-card",
      "target": "the-hierophant"
    },
    {
      "sourceTitle": "Rahu",
      "family": "graha",
      "target": "rahu"
    },
    {
      "sourceTitle": "Rydwan",
      "family": "tarot-card",
      "target": "the-chariot"
    },
    {
      "sourceTitle": "Sprawiedliwość",
      "family": "tarot-card",
      "target": "justice"
    },
    {
      "sourceTitle": "Sąd Ostateczny",
      "family": "tarot-card",
      "target": "judgement"
    },
    {
      "sourceTitle": "Słońce",
      "family": "tarot-card",
      "target": "the-sun"
    },
    {
      "sourceTitle": "Umiarkowanie",
      "family": "tarot-card",
      "target": "temperance"
    },
    {
      "sourceTitle": "Wieża",
      "family": "tarot-card",
      "target": "the-tower"
    },
    {
      "sourceTitle": "Wisielec",
      "family": "tarot-card",
      "target": "the-hanged-man"
    },
    {
      "sourceTitle": "Śmierć",
      "family": "tarot-card",
      "target": "death"
    },
    {
      "sourceTitle": "Świat",
      "family": "tarot-card",
      "target": "the-world"
    }
  ],
  "pt": [
    {
      "sourceTitle": "A Estrela",
      "family": "tarot-card",
      "target": "the-star"
    },
    {
      "sourceTitle": "A Força",
      "family": "tarot-card",
      "target": "strength"
    },
    {
      "sourceTitle": "A Justiça",
      "family": "tarot-card",
      "target": "justice"
    },
    {
      "sourceTitle": "A Roda da Fortuna",
      "family": "tarot-card",
      "target": "wheel-of-fortune"
    },
    {
      "sourceTitle": "Cabra do mar",
      "family": "rashi",
      "target": "capricorn"
    },
    {
      "sourceTitle": "Ganesha Shaturthi",
      "family": "festival",
      "target": "Ganesh Chaturthi Puja"
    },
    {
      "sourceTitle": "Libra",
      "family": "rashi",
      "target": "libra"
    },
    {
      "sourceTitle": "O Diabo",
      "family": "tarot-card",
      "target": "the-devil"
    },
    {
      "sourceTitle": "O Julgamento",
      "family": "tarot-card",
      "target": "judgement"
    },
    {
      "sourceTitle": "O Mago",
      "family": "tarot-card",
      "target": "the-magician"
    },
    {
      "sourceTitle": "O Sol",
      "family": "tarot-card",
      "target": "the-sun"
    },
    {
      "sourceTitle": "Tauro",
      "family": "rashi",
      "target": "taurus"
    }
  ],
  "sa": [
    {
      "sourceTitle": "अक्षय्यतृतीया",
      "family": "festival",
      "target": "Akshaya Tritiya"
    },
    {
      "sourceTitle": "उत्तर फाल्गुनी",
      "family": "nakshatra",
      "target": "uttara-phalguni"
    },
    {
      "sourceTitle": "उत्तरा फल्गुनी",
      "family": "nakshatra",
      "target": "uttara-phalguni"
    },
    {
      "sourceTitle": "कन्यराशिः",
      "family": "rashi",
      "target": "virgo"
    },
    {
      "sourceTitle": "कार्तिकपूर्णिमा",
      "family": "festival",
      "target": "Kartik Purnima"
    },
    {
      "sourceTitle": "गणेशचतिर्थी",
      "family": "festival",
      "target": "Ganesh Chaturthi Puja"
    },
    {
      "sourceTitle": "गुरुपूर्णिमा",
      "family": "festival",
      "target": "Guru Purnima Puja"
    },
    {
      "sourceTitle": "बुद्धपूर्णिमा",
      "family": "festival",
      "target": "Buddha Purnima"
    },
    {
      "sourceTitle": "मिथुन",
      "family": "rashi",
      "target": "gemini"
    },
    {
      "sourceTitle": "मिथुनः राशिः",
      "family": "rashi",
      "target": "gemini"
    },
    {
      "sourceTitle": "मृगशीर्षम्",
      "family": "nakshatra",
      "target": "mrigashira"
    },
    {
      "sourceTitle": "मेषः राशिः",
      "family": "rashi",
      "target": "aries"
    },
    {
      "sourceTitle": "म्रृगशीर्ष",
      "family": "nakshatra",
      "target": "mrigashira"
    },
    {
      "sourceTitle": "विजयदशमी",
      "family": "festival",
      "target": "Dussehra / Vijayadashami"
    },
    {
      "sourceTitle": "वृषः",
      "family": "rashi",
      "target": "taurus"
    },
    {
      "sourceTitle": "वृषः राशिः",
      "family": "rashi",
      "target": "taurus"
    },
    {
      "sourceTitle": "वृषभ राशिः",
      "family": "rashi",
      "target": "taurus"
    },
    {
      "sourceTitle": "वृषभः राशिः",
      "family": "rashi",
      "target": "taurus"
    },
    {
      "sourceTitle": "हनुमज्जयनी",
      "family": "festival",
      "target": "Hanuman Jayanti"
    },
    {
      "sourceTitle": "हनूमज्जयन्ती",
      "family": "festival",
      "target": "Hanuman Jayanti"
    }
  ],
  "uk": [
    {
      "sourceTitle": "Близнята",
      "family": "rashi",
      "target": "gemini"
    },
    {
      "sourceTitle": "Раху",
      "family": "graha",
      "target": "rahu"
    },
    {
      "sourceTitle": "Чарівник",
      "family": "tarot-card",
      "target": "the-magician"
    }
  ]
};
