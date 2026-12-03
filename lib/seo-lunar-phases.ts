export const lunarPhaseGuide = {
  new: {
    en: {
      heading: "New moon and Amavasya",
      answer: "At new moon, the Moon passes roughly between Earth and the Sun. Its sunlit side faces away from Earth. Amavasya is the last tithi of the waning fortnight in the Hindu calendar. To find the observance date in your city, check the local tithi and sunrise in the Panchang.",
    },
    hi: {
      heading: "नया चाँद और अमावस्या",
      answer: "जब चंद्रमा पृथ्वी और सूर्य के बीच की दिशा में होता है, तब उसका प्रकाशित भाग पृथ्वी से दूसरी ओर होता है। इस खगोलीय अवस्था को नया चाँद कहते हैं। हिंदू पंचांग में अमावस्या कृष्ण पक्ष की अंतिम तिथि है। अपने शहर में अमावस्या कब मानी जाएगी, यह देखने के लिए स्थानीय तिथि और सूर्योदय का समय देखें।",
    },
  },
  full: {
    en: {
      heading: "Full moon and Purnima",
      answer: "At full moon, the Moon is opposite the Sun in our sky, and its Earth-facing side looks fully lit. Purnima is the last tithi of the waxing fortnight in the Hindu calendar. For a local festival or vrat, check when that tithi falls in your city’s Panchang.",
    },
    hi: {
      heading: "पूरा चाँद और पूर्णिमा",
      answer: "जब चंद्रमा आकाश में सूर्य की विपरीत दिशा में होता है, तो पृथ्वी की ओर उसका हिस्सा पूरा चमकता दिखाई देता है। इसे पूरा चाँद कहते हैं। पंचांग में पूर्णिमा शुक्ल पक्ष की अंतिम तिथि है। पर्व या व्रत के लिए अपने शहर के पंचांग में देखें कि पूर्णिमा तिथि कब पड़ती है।",
    },
  },
} as const;

export const lunarPhaseIds = ["new", "full"] as const;
