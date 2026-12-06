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
  waxingCrescent: {
    en: {
      heading: "Waxing crescent moon",
      answer: "After new moon, a thin arc of sunlight appears along the Moon’s edge. The bright portion of its disk grows a little each evening until first quarter.",
    },
    hi: {
      heading: "शुक्ल पक्ष का पतला चाँद",
      answer: "अमावस्या के बाद शाम को चाँद एक पतली चाप जैसा दिखने लगता है। अगले दिनों में उसका चमकीला भाग बढ़ता जाता है और फिर आधा चाँद दिखाई देता है।",
    },
  },
  firstQuarter: {
    en: {
      heading: "First quarter moon",
      answer: "Half the lunar disk looks bright. The name “first quarter” describes how far the Moon has travelled through its cycle since new moon. On the following nights its bright portion grows.",
    },
    hi: {
      heading: "शुक्ल पक्ष का आधा चाँद",
      answer: "अमावस्या के बाद जब चंद्र चक्र का लगभग एक चौथाई भाग पूरा होता है, तब पृथ्वी से चाँद की आधी गोलाई रोशन दिखती है। अगली रातों में यह रोशन हिस्सा बढ़ता है।",
    },
  },
  waxingGibbous: {
    en: {
      heading: "Waxing gibbous moon",
      answer: "Between first quarter and full moon, more than half of the disk appears sunlit. The dark sliver shrinks as full moon approaches.",
    },
    hi: {
      heading: "पूर्णिमा से पहले का बढ़ता चाँद",
      answer: "शुक्ल पक्ष में आधा चाँद दिखने के बाद उसकी आधी से अधिक गोलाई चमकने लगती है। पूर्णिमा पास आने के साथ अँधेरा हिस्सा छोटा होता जाता है।",
    },
  },
  waningGibbous: {
    en: {
      heading: "Waning gibbous moon",
      answer: "After full moon, the bright portion begins to shrink. More than half of the disk still looks lit until the Moon reaches last quarter.",
    },
    hi: {
      heading: "पूर्णिमा के बाद का घटता चाँद",
      answer: "पूर्णिमा के बाद चाँद का चमकीला भाग घटने लगता है। कृष्ण पक्ष का आधा चाँद दिखने तक उसकी आधी से अधिक गोलाई रोशन दिखाई देती है।",
    },
  },
  lastQuarter: {
    en: {
      heading: "Last quarter moon",
      answer: "Half of the disk appears bright again, about three quarters of the way through the cycle. Over the next several days the bright half narrows into a crescent.",
    },
    hi: {
      heading: "कृष्ण पक्ष का आधा चाँद",
      answer: "पूर्णिमा के बाद चाँद की रोशनी घटते-घटते उसकी आधी गोलाई तक रह जाती है। चंद्र चक्र का लगभग तीन चौथाई भाग बीत चुका होता है। अगली रातों में रोशन हिस्सा और पतला होता है।",
    },
  },
  waningCrescent: {
    en: {
      heading: "Waning crescent moon",
      answer: "A slender illuminated arc remains between last quarter and new moon. This narrowing crescent can often be seen in the eastern sky before sunrise.",
    },
    hi: {
      heading: "अमावस्या से पहले का पतला चाँद",
      answer: "कृष्ण पक्ष में आधा चाँद दिखने के बाद उसका चमकीला हिस्सा पतली चाप जैसा रह जाता है। अमावस्या से पहले यह चाँद अक्सर सूर्योदय से पहले पूर्व दिशा में दिखाई देता है।",
    },
  },
} as const;

export type LunarPhaseId = keyof typeof lunarPhaseGuide;
export const lunarPhaseIds = [
  "new", "waxingCrescent", "firstQuarter", "waxingGibbous",
  "full", "waningGibbous", "lastQuarter", "waningCrescent",
] as const satisfies readonly LunarPhaseId[];
