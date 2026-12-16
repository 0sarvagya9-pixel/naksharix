/** Educational descriptions only. These entries do not establish an event date,
 * a bookable service, a local muhurat, or a promised spiritual result.
 * Source receipts and title provenance: docs/seo-puja-drekkana-sources.json. */
export const pujaEducationalReferences = [
  {
    slug: "kali-puja",
    id: "puja-kali-puja",
    heading: "Kali Puja",
    names: ["Kali Puja"],
    answer: "Kali Puja is a Hindu observance devoted to Goddess Kali, especially associated with West Bengal. Its autumn celebration takes place on Amavasya, the new-moon night. Confirm the date and night-time observance for your city and tradition; a Diwali date for another location does not establish a local Kali Puja schedule.",
    paragraphs: [
      "The Ministry of Tourism describes decorated community spaces, worship of Kali images, night-time prayers, flower and food offerings, and immersion of festival images. These describe the celebration in its account; household and temple practices can differ.",
      "Before attending, check the particular temple or community organiser's programme and visitor arrangements. For a ceremony, choose the location and year first, then verify the local Amavasya interval and the tradition followed with a local Panchang and priest."
    ],
    sources: [
      { label: "Ministry of Tourism: Kali Puja", href: "https://www.incredibleindia.gov.in/en/festivals-and-events/kali-puja" }
    ]
  },
  {
    slug: "rudrabhishek",
    id: "puja-rudrabhishek",
    heading: "Rudrabhishek",
    names: ["Rudrabhishek", "Rudrabhisheka", "Rudrabhishekam"],
    answer: "Rudrabhishek, also called Rudrabhisheka or Rudrabhishekam, is a Shiva worship ritual in which abhisheka, the ceremonial bathing of the Shiva linga, accompanies Rudra recitation. The name identifies the rite; it does not establish a festival date, a local ceremony time or a confirmed booking.",
    paragraphs: [
      "Tirumala Tirupati Devasthanams documents Panchamruta Abhishekam and Rudrabhishekam at S.V. Vedic University during its 1 March 2022 Mahashivaratri observance. Its account describes offerings and Rudra, Namaka and Chamaka recitation. This is a recorded example of a particular ceremony, not a universal sequence for every tradition.",
      "Ask the officiating temple or priest which form of the rite will be performed, what materials and recitations it includes, and how participation is arranged. The calendar's educational dates do not reserve a priest or confirm a Puja service."
    ],
    sources: [
      { label: "TTD: the documented Rudrabhishekam ceremony", href: "https://news.tirumala.org/mahaanyasa-purvaka-ekadasa-rudrabhishekam-held-at-dhyanaramam/" },
      { label: "TTD: Sanctorum of Lord Venkateswara, pp. 30–31", href: "https://ebooks.tirumala.org/downloads/sanctorum_of_lord_venkateswara.pdf#page=25" }
    ]
  },
  {
    slug: "janmashtami",
    id: "puja-janmashtami",
    heading: "Janmashtami",
    names: ["Janmashtami", "Krishna Janmashtami"],
    answer: "Janmashtami is a Hindu festival celebrating the birth of Krishna. Kerala Tourism describes the observance among Krishna temple traditions and records Janmashtami as a principal festival at a Krishna temple in Maravanthuruth. The festival name refers to the celebration; Rohini is a Nakshatra used in its calendrical tradition.",
    paragraphs: [
      "Kerala Tourism's Sreekrishna Jayanthi account describes worship of Krishna, hymns and devotional readings, and explains that Ashtami Tithi and Rohini Nakshatra need not coincide. These are distinct calendar elements, so a festival date needs the year, location and observance convention.",
      "Check the chosen temple's calendar or a local Panchang when planning a visit. This identity guide gives no local date or ceremony time; the regional temple account is evidence of the festival tradition, not a nationwide schedule."
    ],
    sources: [
      { label: "Kerala Tourism: Sreekrishna Jayanthi", href: "https://www.keralatourism.org/1000festivals/assets/uploads/pdf/1507716309-0.pdf#page=2" },
      { label: "Kerala Tourism: Maravanthuruth directory, p. 74 (Malayalam)", href: "https://www.keralatourism.org/responsible-tourism/documents/vaikom-resource-directories/Maravanthuruth.pdf#page=74" }
    ]
  },
  {
    slug: "holi",
    id: "puja-holi",
    heading: "Holi",
    names: ["Holi"],
    answer: "Holi is a spring festival associated with coloured powders, water and community celebrations. Holika Dahan is the ceremonial bonfire observance on the preceding evening. Check the local calendar for each observance separately when planning worship or attending a celebration.",
    paragraphs: [
      "The Ministry of Tourism connects Holika Dahan with the traditional story of Prahlada and Holika, and describes Holi's colour play, music and shared food. These traditions are expressed differently by local communities and temples.",
      "A listing for the colour celebration does not by itself give the local Holika Dahan time. Confirm the named event, location, year and organiser's programme before making plans."
    ],
    sources: [
      { label: "Ministry of Tourism: Holi", href: "https://www.incredibleindia.gov.in/en/festivals-and-events/holi" }
    ]
  }
] as const;

export type PujaReferenceSlug = (typeof pujaEducationalReferences)[number]["slug"];
