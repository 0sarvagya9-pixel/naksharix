export const festivalGuide = {
  vivah: {
    event: "Vivah Panchami",
    source: "https://ntb.gov.np/vivah-panchami",
    en: { heading: "Vivah Panchami", answer: "Janakpur celebrates the wedding of Sita and Rama on Vivah Panchami. Families and pilgrims gather there for a ceremonial re-enactment of the wedding." },
    hi: { heading: "विवाह पंचमी", answer: "विवाह पंचमी पर जनकपुर में सीता और राम के विवाह का उत्सव मनाया जाता है। परिवार और तीर्थयात्री वहाँ विवाह की रस्मों का आयोजन देखने आते हैं।" },
  },
  bhairav: {
    event: "Kalabhairav Jayanti",
    source: "https://www.incredibleindia.gov.in/en/uttar-pradesh/varanasi/kaal-bhairav-temple",
    en: { heading: "Kalabhairav Jayanti", answer: "Bhairava Ashtami is an annual observance at Varanasi’s Kaal Bhairav temple. The shrine is dedicated to Bhairava, whom devotees honour as the guardian of Kashi." },
    hi: { heading: "कालभैरव जयंती", answer: "वाराणसी के कालभैरव मंदिर में भैरव अष्टमी का वार्षिक उत्सव मनाया जाता है। भक्त कालभैरव को काशी का रक्षक मानते हैं।" },
  },
  makar: {
    event: "Makar Sankranti / Surya Puja",
    source: "https://www.incredibleindia.gov.in/en/festivals-and-events/maharashtra/makar-sankranti",
    en: { heading: "Makar Sankranti", answer: "Makar Sankranti marks the Sun’s entry into Makara in the traditional calendar. In Maharashtra, sesame and jaggery sweets are exchanged as part of the harvest celebration." },
    hi: { heading: "मकर संक्रांति", answer: "पारंपरिक पंचांग में सूर्य के मकर राशि में प्रवेश को मकर संक्रांति कहते हैं। महाराष्ट्र में इस फसल उत्सव पर तिल और गुड़ से बनी मिठाइयाँ बाँटने की परंपरा है।" },
  },
  vasant: {
    event: "Vasant Panchami / Saraswati Puja",
    source: "https://www.utsav.gov.in/view-event/vasantha-panchami-1",
    en: { heading: "Vasant Panchami", answer: "Vasant Panchami honours Saraswati, the goddess of learning. At Basara in Telangana, some families mark the occasion by helping young children begin to write." },
    hi: { heading: "वसंत पंचमी", answer: "वसंत पंचमी विद्या की देवी सरस्वती का पर्व है। तेलंगाना के बासरा में कुछ परिवार इस अवसर पर छोटे बच्चों का अक्षरारंभ कराते हैं।" },
  },
  shivaratri: {
    event: "Maha Shivaratri / Shiva Puja",
    source: "https://www.incredibleindia.gov.in/en/festivals-and-events/maha-shivratri",
    en: { heading: "Maha Shivaratri", answer: "Maha Shivaratri is the annual night of worship dedicated to Shiva. Observances include night vigils and prayer. At Chidambaram, devotees also honour Shiva through dance." },
    hi: { heading: "महाशिवरात्रि", answer: "महाशिवरात्रि शिव की आराधना का वार्षिक पर्व है। कई भक्त इस रात जागरण और प्रार्थना करते हैं। चिदंबरम में नृत्य के माध्यम से भी शिव की आराधना की जाती है।" },
  },
  devutthana: {
    event: "Devutthana Ekadashi",
    source: "https://utsav.gov.in/public/view-event/kartiki-ekadashi-pandharpur-vitthala-rukmini-temple",
    en: { heading: "Devutthana Ekadashi", answer: "Prabodhini Ekadashi falls on the eleventh lunar day of Kartik’s waxing fortnight. In Maharashtra, pilgrims travel to Pandharpur for the Kartiki Ekadashi observance at the Vitthal temple." },
    hi: { heading: "देवउठनी एकादशी", answer: "प्रबोधिनी एकादशी कार्तिक मास के शुक्ल पक्ष की ग्यारहवीं तिथि है। महाराष्ट्र में कार्तिकी एकादशी पर तीर्थयात्री पंढरपुर के विठ्ठल मंदिर जाते हैं।" },
  },
} as const;

export type FestivalGuideKey = keyof typeof festivalGuide;
