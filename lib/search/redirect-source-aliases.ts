// Public source aliases with authored redirects or pinned article identity text.
// This dataset is distinct from literal article titles. It is only used in preview.
// CC BY-SA 4.0 Wikipedia identity metadata + CC0 Wikidata associations.
// Attribution, exact snapshot hashes, target revisions, and evidence limitations:
// docs/seo-redirect-alias-sources.json. Individual evidence modes remain distinct.
export type RedirectSourceAlias = {
  readonly family: "tarot-card" | "tithi";
  readonly target: string;
  readonly sourceTitle: string;
  readonly paksha?: "shukla";
  readonly requiresTithiContext?: true;
};

export const redirectSourceAliases: Readonly<Record<string, ReadonlyArray<RedirectSourceAlias>>> = {
  "bho": [
    {
      "family": "tithi",
      "target": "chaturthi",
      "sourceTitle": "चउथ"
    },
    {
      "family": "tithi",
      "target": "purnima",
      "sourceTitle": "पूर्णिमा"
    },
    {
      "family": "tithi",
      "target": "saptami",
      "sourceTitle": "सप्तमी"
    }
  ],
  "en": [
    {
      "family": "tarot-card",
      "target": "the-high-priestess",
      "sourceTitle": "The Popess"
    },
    {
      "family": "tithi",
      "target": "pratipada",
      "sourceTitle": "Prathama"
    },
    {
      "family": "tithi",
      "target": "trayodashi",
      "sourceTitle": "Thrayodashi"
    }
  ],
  "es": [
    {
      "family": "tarot-card",
      "target": "the-hierophant",
      "sourceTitle": "El Hierofante"
    },
    {
      "family": "tithi",
      "target": "ekadashi",
      "sourceTitle": "Ekadashi"
    },
    {
      "family": "tithi",
      "target": "ekadashi",
      "sourceTitle": "Ekadashí"
    },
    {
      "family": "tithi",
      "target": "ekadashi",
      "sourceTitle": "Ekadasi"
    },
    {
      "family": "tithi",
      "target": "ekadashi",
      "sourceTitle": "Ekadaśi"
    },
    {
      "family": "tithi",
      "target": "ekadashi",
      "sourceTitle": "Ekadaśī"
    },
    {
      "family": "tithi",
      "target": "ekadashi",
      "sourceTitle": "Ekádashi"
    },
    {
      "family": "tithi",
      "target": "ekadashi",
      "sourceTitle": "Ekádasi"
    },
    {
      "family": "tithi",
      "target": "ekadashi",
      "sourceTitle": "Ekādaśi"
    },
    {
      "family": "tithi",
      "target": "ekadashi",
      "sourceTitle": "Ekādaśī"
    }
  ],
  "fr": [
    {
      "family": "tarot-card",
      "target": "death",
      "sourceTitle": "Arcane sans nom"
    },
    {
      "family": "tarot-card",
      "target": "death",
      "sourceTitle": "Arcane XIII"
    },
    {
      "family": "tarot-card",
      "target": "the-hermit",
      "sourceTitle": "L'Hermite"
    }
  ],
  "he": [
    {
      "family": "tarot-card",
      "target": "the-hierophant",
      "sourceTitle": "האפיפיור"
    },
    {
      "family": "tarot-card",
      "target": "the-high-priestess",
      "sourceTitle": "האפיפיורית"
    },
    {
      "family": "tarot-card",
      "target": "strength",
      "sourceTitle": "עוצמה"
    }
  ],
  "hi": [
    {
      "family": "tithi",
      "target": "amavasya",
      "sourceTitle": "अमावस"
    },
    {
      "family": "tithi",
      "target": "ashtami",
      "sourceTitle": "आठें"
    },
    {
      "family": "tithi",
      "target": "ekadashi",
      "sourceTitle": "एकादशी"
    },
    {
      "family": "tithi",
      "target": "chaturthi",
      "sourceTitle": "चौथ"
    },
    {
      "family": "tithi",
      "target": "chaturdashi",
      "sourceTitle": "चौदस"
    },
    {
      "family": "tithi",
      "target": "tritiya",
      "sourceTitle": "तीज",
      "requiresTithiContext": true
    },
    {
      "family": "tithi",
      "target": "trayodashi",
      "sourceTitle": "तेरस"
    },
    {
      "family": "tithi",
      "target": "dashami",
      "sourceTitle": "दसमी"
    },
    {
      "family": "tithi",
      "target": "dwitiya",
      "sourceTitle": "दूज"
    },
    {
      "family": "tithi",
      "target": "navami",
      "sourceTitle": "नौमी"
    },
    {
      "family": "tithi",
      "target": "purnima",
      "sourceTitle": "पूरनमासी"
    },
    {
      "family": "tithi",
      "target": "purnima",
      "sourceTitle": "पूर्णीमा"
    },
    {
      "family": "tithi",
      "target": "dwadashi",
      "sourceTitle": "बारस"
    },
    {
      "family": "tithi",
      "target": "saptami",
      "sourceTitle": "सातें"
    }
  ],
  "it": [
    {
      "family": "tarot-card",
      "target": "the-tower",
      "sourceTitle": "Il Fulmine"
    },
    {
      "family": "tarot-card",
      "target": "death",
      "sourceTitle": "L'Arcano senza nome"
    },
    {
      "family": "tarot-card",
      "target": "the-magician",
      "sourceTitle": "L'Artigiano"
    },
    {
      "family": "tarot-card",
      "target": "the-world",
      "sourceTitle": "Trionfo XXI"
    }
  ],
  "ja": [
    {
      "family": "tarot-card",
      "target": "the-hanged-man",
      "sourceTitle": "ハングドマン"
    },
    {
      "family": "tarot-card",
      "target": "the-hanged-man",
      "sourceTitle": "吊られた男"
    },
    {
      "family": "tarot-card",
      "target": "the-hanged-man",
      "sourceTitle": "吊るされた男"
    }
  ],
  "ko": [
    {
      "family": "tarot-card",
      "target": "the-hanged-man",
      "sourceTitle": "매달린 남자"
    }
  ],
  "ne": [
    {
      "family": "tithi",
      "target": "ekadashi",
      "sourceTitle": "एकादशी"
    },
    {
      "family": "tithi",
      "target": "chaturdashi",
      "sourceTitle": "शुक्ल चतुर्दशी",
      "paksha": "shukla"
    }
  ],
  "nl": [
    {
      "family": "tarot-card",
      "target": "the-magician",
      "sourceTitle": "De Magier"
    }
  ],
  "or": [
    {
      "family": "tithi",
      "target": "dwadashi",
      "sourceTitle": "ଦ୍ବାଦଶୀ"
    },
    {
      "family": "tithi",
      "target": "dwitiya",
      "sourceTitle": "ଦ୍ବିତୀୟା"
    },
    {
      "family": "tithi",
      "target": "dwadashi",
      "sourceTitle": "ଦ୍ଵାଦଶୀ"
    },
    {
      "family": "tithi",
      "target": "dwitiya",
      "sourceTitle": "ଦ୍ଵିତୀୟା"
    },
    {
      "family": "tithi",
      "target": "purnima",
      "sourceTitle": "ପୁର୍ଣ୍ଣିମା"
    },
    {
      "family": "tithi",
      "target": "purnima",
      "sourceTitle": "ପୂର୍ଣ୍ଣମୀ"
    }
  ],
  "pt": [
    {
      "family": "tarot-card",
      "target": "the-high-priestess",
      "sourceTitle": "A Sacerdotisa"
    },
    {
      "family": "tarot-card",
      "target": "temperance",
      "sourceTitle": "A Temperança (tarô)"
    },
    {
      "family": "tarot-card",
      "target": "the-hanged-man",
      "sourceTitle": "O Dependurado"
    }
  ],
  "ro": [
    {
      "family": "tarot-card",
      "target": "the-fool",
      "sourceTitle": "Nebun (Tarot)"
    }
  ],
  "sa": [
    {
      "family": "tithi",
      "target": "purnima",
      "sourceTitle": "पौर्णिमा"
    }
  ],
  "sr": [
    {
      "family": "tarot-card",
      "target": "the-magician",
      "sourceTitle": "Чаробњак"
    }
  ],
  "sv": [
    {
      "family": "tarot-card",
      "target": "wheel-of-fortune",
      "sourceTitle": "Lyckans hjul"
    }
  ],
  "ta": [
    {
      "family": "tithi",
      "target": "ashtami",
      "sourceTitle": "அஷ்டமி"
    }
  ],
  "te": [
    {
      "family": "tithi",
      "target": "ekadashi",
      "sourceTitle": "ఏకాదశులు",
      "requiresTithiContext": true
    },
    {
      "family": "tithi",
      "target": "chaturthi",
      "sourceTitle": "చతుర్థి"
    },
    {
      "family": "tithi",
      "target": "dwitiya",
      "sourceTitle": "ద్వితీయ"
    }
  ],
  "tr": [
    {
      "family": "tarot-card",
      "target": "the-hanged-man",
      "sourceTitle": "Asılan Adam (Tarot kartı)"
    },
    {
      "family": "tarot-card",
      "target": "the-lovers",
      "sourceTitle": "Aşıklar (Tarot kartı)"
    },
    {
      "family": "tarot-card",
      "target": "the-high-priestess",
      "sourceTitle": "Kadın Papa"
    }
  ],
  "uk": [
    {
      "family": "tarot-card",
      "target": "the-magician",
      "sourceTitle": "Маг"
    }
  ]
};
